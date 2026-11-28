import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app, createClaim, createUsers, loginAs, prisma, request, resetDatabase } from './helpers.js';

let users;
let admin;

beforeEach(async () => {
  await resetDatabase();
  users = await createUsers();
  admin = await loginAs(users.admin);
});

afterAll(() => prisma.$disconnect());

describe('User management', () => {
  it('creates an employee assigned to a manager, with a hashed password', async () => {
    const res = await admin.post('/api/admin/users').send({
      name: 'New Hire',
      email: 'New.Hire@Test.local',
      password: 'Welcome123',
      role: 'EMPLOYEE',
      managerId: users.mgr2.id,
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'New Hire', email: 'new.hire@test.local', role: 'EMPLOYEE', managerId: users.mgr2.id });
    expect(res.body.data.password).toBeUndefined();

    const inDb = await prisma.user.findUnique({ where: { email: 'new.hire@test.local' } });
    expect(inDb.password).not.toBe('Welcome123');
    expect(inDb.password).toMatch(/^\$2[aby]\$/);

    // The new user can log in with the password the admin chose.
    const login = await request(app).post('/api/auth/login').send({ email: 'new.hire@test.local', password: 'Welcome123' });
    expect(login.status).toBe(200);
    expect(login.body.data.user.role).toBe('EMPLOYEE');
  });

  it('creates managers and admins without a manager', async () => {
    const mgr = await admin
      .post('/api/admin/users')
      .send({ name: 'Boss', email: 'boss@test.local', password: 'Manager123', role: 'MANAGER', managerId: null });
    expect(mgr.status).toBe(201);
    expect(mgr.body.data).toMatchObject({ role: 'MANAGER', managerId: null });

    const adm = await admin
      .post('/api/admin/users')
      .send({ name: 'Second Admin', email: 'admin2@test.local', password: 'Admin1234', role: 'ADMIN' });
    expect(adm.status).toBe(201);
    expect(adm.body.data.managerId).toBeNull();
  });

  it.each(['MANAGER', 'ADMIN'])('rejects assigning a manager to a new %s', async (role) => {
    const res = await admin
      .post('/api/admin/users')
      .send({ name: 'Boss', email: `x-${role}@test.local`, password: 'Manager123', role, managerId: users.mgr1.id });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ field: 'managerId', message: 'Only employees can be assigned to a manager' }]);
    expect(await prisma.user.count({ where: { email: `x-${role}@test.local` } })).toBe(0);
  });

  it('rejects assigning a manager to an existing manager or admin on update', async () => {
    const res = await admin.put(`/api/admin/users/${users.mgr2.id}`).send({ managerId: users.mgr1.id });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Only employees can be assigned to a manager');

    const promote = await admin.put(`/api/admin/users/${users.emp3.id}`).send({ role: 'ADMIN', managerId: users.mgr2.id });
    expect(promote.status).toBe(400);
  });

  it('clears the manager when an employee becomes a manager', async () => {
    const res = await admin.put(`/api/admin/users/${users.emp2.id}`).send({ role: 'MANAGER', managerId: null });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ role: 'MANAGER', managerId: null });
  });

  it('rejects an employee assigned to a non-existent manager', async () => {
    const res = await admin
      .post('/api/admin/users')
      .send({ name: 'Emp', email: 'ghost@test.local', password: 'Password1', role: 'EMPLOYEE', managerId: 999999 });
    expect(res.status).toBe(400);
  });

  it('requires a valid manager for employees', async () => {
    const noManager = await admin.post('/api/admin/users').send({ name: 'Emp', email: 'e@test.local', password: 'Password1', role: 'EMPLOYEE' });
    expect(noManager.status).toBe(400);

    const notAManager = await admin
      .post('/api/admin/users')
      .send({ name: 'Emp', email: 'e@test.local', password: 'Password1', role: 'EMPLOYEE', managerId: users.emp2.id });
    expect(notAManager.status).toBe(400);
    expect(notAManager.body.error.message).toMatch(/not a manager/);
  });

  it('rejects duplicate emails and weak passwords', async () => {
    const dup = await admin.post('/api/admin/users').send({ name: 'Dup', email: 'emp1@test.local', password: 'Password1', role: 'MANAGER' });
    expect(dup.status).toBe(409);

    const weak = await admin.post('/api/admin/users').send({ name: 'Weak', email: 'weak@test.local', password: 'short', role: 'MANAGER' });
    expect(weak.status).toBe(400);
  });

  it('lists users with filtering, without password hashes', async () => {
    const res = await admin.get('/api/admin/users?role=EMPLOYEE');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(3);
    expect(JSON.stringify(res.body)).not.toContain('password');

    const search = await admin.get('/api/admin/users?search=manager two');
    expect(search.body.data.items.map((u) => u.email)).toEqual(['mgr2@test.local']);
  });

  it('changes a user role and manager assignment, moving pending claims to the new manager', async () => {
    const pending = await createClaim(users.emp1);
    const done = await createClaim(users.emp1, { status: 'APPROVED' });

    const res = await admin.put(`/api/admin/users/${users.emp1.id}`).send({ managerId: users.mgr2.id });
    expect(res.status).toBe(200);
    expect(res.body.data.managerId).toBe(users.mgr2.id);

    expect((await prisma.expenseClaim.findUnique({ where: { id: pending.id } })).managerId).toBe(users.mgr2.id);
    expect((await prisma.expenseClaim.findUnique({ where: { id: done.id } })).managerId).toBe(users.mgr1.id);

    const promote = await admin.put(`/api/admin/users/${users.emp2.id}`).send({ role: 'MANAGER' });
    expect(promote.status).toBe(200);
    expect(promote.body.data).toMatchObject({ role: 'MANAGER', managerId: null });
  });

  it('blocks demoting a manager who still has employees', async () => {
    const res = await admin.put(`/api/admin/users/${users.mgr1.id}`).send({ role: 'EMPLOYEE', managerId: users.mgr2.id });
    expect(res.status).toBe(409);
  });

  it('does not let an admin change their own role or delete themselves', async () => {
    expect((await admin.put(`/api/admin/users/${users.admin.id}`).send({ role: 'EMPLOYEE', managerId: users.mgr1.id })).status).toBe(400);
    expect((await admin.delete(`/api/admin/users/${users.admin.id}`)).status).toBe(400);
  });

  it('deletes a user without related records, but not one with claims', async () => {
    const created = await admin.post('/api/admin/users').send({ name: 'Temp', email: 'temp@test.local', password: 'Password1', role: 'MANAGER' });
    expect((await admin.delete(`/api/admin/users/${created.body.data.id}`)).status).toBe(200);
    expect(await prisma.user.findUnique({ where: { id: created.body.data.id } })).toBeNull();

    await createClaim(users.emp3);
    expect((await admin.delete(`/api/admin/users/${users.emp3.id}`)).status).toBe(409);
  });

  it('non-admins cannot manage users', async () => {
    const mgr = await loginAs(users.mgr1);
    expect((await mgr.get('/api/admin/users')).status).toBe(403);
    expect((await mgr.post('/api/admin/users').send({ name: 'X', email: 'x@test.local', password: 'Password1', role: 'ADMIN' })).status).toBe(403);
  });
});

describe('Claims overview', () => {
  it('views all claims across employees and managers', async () => {
    await createClaim(users.emp1);
    await createClaim(users.emp3, { status: 'REJECTED' });
    const res = await admin.get('/api/admin/claims');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);

    const rejected = await admin.get('/api/admin/claims?status=REJECTED');
    expect(rejected.body.data.items).toHaveLength(1);
  });

  it('can open any claim details', async () => {
    const claim = await createClaim(users.emp3);
    expect((await admin.get(`/api/claims/${claim.id}`)).status).toBe(200);
  });

  it('admin dashboard totals come from the database', async () => {
    await createClaim(users.emp1, { amount: 100 });
    await createClaim(users.emp2, { amount: 40, status: 'APPROVED' });
    await createClaim(users.emp3, { amount: 10, status: 'REJECTED' });
    const res = await admin.get('/api/admin/dashboard');
    expect(res.body.data.summary).toMatchObject({
      totalSubmittedAmount: 150,
      totalApprovedAmount: 40,
      pendingCount: 1,
      rejectedCount: 1,
    });
    expect(res.body.data.users).toEqual({ ADMIN: 1, MANAGER: 2, EMPLOYEE: 3 });
  });
});
