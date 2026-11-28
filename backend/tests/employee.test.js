import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createClaim, createUsers, loginAs, prisma, resetDatabase, yesterday } from './helpers.js';

let users;
let emp1;

beforeEach(async () => {
  await resetDatabase();
  users = await createUsers();
  emp1 = await loginAs(users.emp1);
});

afterAll(() => prisma.$disconnect());

describe('Submitting claims', () => {
  it('submits a valid expense claim assigned to the employee’s manager', async () => {
    const res = await emp1
      .post('/api/claims')
      .field('amount', '125.50')
      .field('date', yesterday())
      .field('category', 'MEALS')
      .field('description', '  Client lunch  ');

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      amount: 125.5,
      category: 'MEALS',
      date: yesterday(),
      description: 'Client lunch',
      status: 'SUBMITTED',
      employeeId: users.emp1.id,
      managerId: users.mgr1.id,
      hasReceipt: false,
    });

    const inDb = await prisma.expenseClaim.findUnique({ where: { id: res.body.data.id } });
    expect(Number(inDb.amount)).toBe(125.5);
  });

  it('ignores employeeId / managerId / status sent by the client', async () => {
    const res = await emp1.post('/api/claims').send({
      amount: 10,
      date: yesterday(),
      category: 'TRAVEL',
      description: 'Bus ticket',
      employeeId: users.emp3.id,
      managerId: users.mgr2.id,
      status: 'APPROVED',
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ employeeId: users.emp1.id, managerId: users.mgr1.id, status: 'SUBMITTED' });
  });

  it.each([
    [{ amount: '0' }, 'amount', 'Amount must be greater than zero'],
    [{ amount: '-20' }, 'amount', 'Amount must be greater than zero'],
    [{ amount: 'abc' }, 'amount', undefined],
    [{ amount: '10.123' }, 'amount', undefined],
    [{ date: '2026-02-30' }, 'date', 'Date is not a valid calendar date'],
    [{ date: '2999-01-01' }, 'date', 'Date cannot be in the future'],
    [{ date: '' }, 'date', undefined],
    [{ category: 'CASINO' }, 'category', 'Select a valid category'],
    [{ description: '   ' }, 'description', undefined],
  ])('rejects invalid input %o', async (override, field, message) => {
    const body = { amount: '50', date: yesterday(), category: 'TRAVEL', description: 'Valid description', ...override };
    const res = await emp1.post('/api/claims').send(body);
    expect(res.status).toBe(400);
    const detail = res.body.error.details.find((d) => d.field === field);
    expect(detail).toBeDefined();
    if (message) expect(detail.message).toBe(message);
  });

  it('rejects a completely empty submission', async () => {
    const res = await emp1.post('/api/claims').send({});
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toEqual(
      expect.arrayContaining(['amount', 'date', 'category', 'description']),
    );
    expect(await prisma.expenseClaim.count()).toBe(0);
  });

  it('requires authentication to submit', async () => {
    const { default: request } = await import('supertest');
    const { default: app } = await import('../src/app.js');
    const res = await request(app).post('/api/claims').send({});
    expect(res.status).toBe(401);
  });

  it('does not let managers or admins submit claims', async () => {
    const mgr = await loginAs(users.mgr1);
    const res = await mgr.post('/api/claims').send({ amount: 5, date: yesterday(), category: 'TRAVEL', description: 'Bus' });
    expect(res.status).toBe(403);
  });
});

describe('Viewing claims', () => {
  it('lists only the employee’s own claims, with pagination', async () => {
    await createClaim(users.emp1, { description: 'mine 1' });
    await createClaim(users.emp1, { description: 'mine 2' });
    await createClaim(users.emp2, { description: 'not mine' });

    const res = await emp1.get('/api/claims/my?page=1&pageSize=1');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.pagination).toMatchObject({ page: 1, pageSize: 1, total: 2, totalPages: 2 });

    const all = await emp1.get('/api/claims/my');
    expect(all.body.data.items.every((c) => c.employeeId === users.emp1.id)).toBe(true);
  });

  it('filters own claims by status', async () => {
    await createClaim(users.emp1, { status: 'APPROVED' });
    await createClaim(users.emp1);
    const res = await emp1.get('/api/claims/my?status=APPROVED');
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].status).toBe('APPROVED');
  });

  it('views the details of an own claim', async () => {
    const claim = await createClaim(users.emp1);
    const res = await emp1.get(`/api/claims/${claim.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: claim.id, employee: { id: users.emp1.id }, manager: { id: users.mgr1.id } });
  });

  it('cannot access another employee’s claim', async () => {
    const other = await createClaim(users.emp2);
    const res = await emp1.get(`/api/claims/${other.id}`);
    expect(res.status).toBe(403);
  });

  it('returns 404 for a missing claim and 400 for a bad id', async () => {
    expect((await emp1.get('/api/claims/999999')).status).toBe(404);
    expect((await emp1.get('/api/claims/abc')).status).toBe(400);
  });

  it('employee dashboard summary is calculated from own claims only', async () => {
    await createClaim(users.emp1, { amount: 100 });
    await createClaim(users.emp1, { amount: 50.25, status: 'APPROVED' });
    await createClaim(users.emp1, { amount: 20, status: 'REJECTED' });
    await createClaim(users.emp2, { amount: 999 });

    const res = await emp1.get('/api/employee/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.data.summary).toMatchObject({
      totalClaims: 3,
      totalSubmittedAmount: 170.25,
      totalApprovedAmount: 50.25,
      pendingCount: 1,
      rejectedCount: 1,
    });
    expect(res.body.data.recentClaims).toHaveLength(3);
  });
});

describe('Restrictions', () => {
  it('cannot approve or reject a claim', async () => {
    const claim = await createClaim(users.emp1);
    expect((await emp1.patch(`/api/manager/claims/${claim.id}/approve`)).status).toBe(403);
    expect((await emp1.patch(`/api/manager/claims/${claim.id}/reject`)).status).toBe(403);
    const after = await prisma.expenseClaim.findUnique({ where: { id: claim.id } });
    expect(after.status).toBe('SUBMITTED');
  });

  it('cannot access admin or manager endpoints', async () => {
    expect((await emp1.get('/api/admin/claims')).status).toBe(403);
    expect((await emp1.get('/api/manager/claims')).status).toBe(403);
  });

  it('can edit an own claim while it is still SUBMITTED', async () => {
    const claim = await createClaim(users.emp1);
    const res = await emp1
      .put(`/api/claims/${claim.id}`)
      .send({ amount: '75', date: yesterday(), category: 'TRANSPORT', description: 'Updated' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ amount: 75, category: 'TRANSPORT', description: 'Updated' });
  });

  it('cannot edit a claim after a manager decision', async () => {
    const claim = await createClaim(users.emp1, { status: 'APPROVED' });
    const res = await emp1
      .put(`/api/claims/${claim.id}`)
      .send({ amount: '75', date: yesterday(), category: 'TRANSPORT', description: 'Sneaky edit' });
    expect(res.status).toBe(409);
    const after = await prisma.expenseClaim.findUnique({ where: { id: claim.id } });
    expect(after.description).toBe('Taxi to the airport');
  });

  it('cannot edit another employee’s claim', async () => {
    const claim = await createClaim(users.emp2);
    const res = await emp1
      .put(`/api/claims/${claim.id}`)
      .send({ amount: '1', date: yesterday(), category: 'TRAVEL', description: 'Hijack' });
    expect(res.status).toBe(403);
  });
});
