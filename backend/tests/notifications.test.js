import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as events from '../src/services/events.service.js';
import {
  app,
  createClaim,
  createUsers,
  invitationTokenFor,
  loginAs,
  mailer,
  prisma,
  processOutbox,
  request,
  resetDatabase,
  yesterday,
} from './helpers.js';

let users;

beforeEach(async () => {
  await resetDatabase();
  users = await createUsers();
});

afterAll(() => prisma.$disconnect());

const notificationsOf = (user) => prisma.notification.findMany({ where: { recipientId: user.id }, orderBy: { id: 'asc' } });

async function submitClaim(agent, amount = '1500') {
  const res = await agent.post('/api/claims').send({ amount, date: yesterday(), category: 'TRAVEL', description: 'Cab to client office' });
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('Employee notifications', () => {
  it('submission: confirmation to the employee (in-app + email)', async () => {
    const emp = await loginAs(users.emp1);
    const claim = await submitClaim(emp);

    const [n] = await notificationsOf(users.emp1);
    expect(n).toMatchObject({
      type: 'CLAIM_SUBMITTED',
      title: 'Expense Claim Submitted',
      relatedEntityId: claim.id,
      link: `/employee/claims/${claim.id}`,
      isRead: false,
    });
    expect(n.message).toMatch(/submitted successfully/);

    await processOutbox();
    const [mail] = mailer.to('emp1@test.local');
    expect(mail.subject).toMatch(/Expense claim submitted/);
    expect(mail.html).toContain('₹1,500.00');
  });

  it('approval: employee is told the amount and the manager name', async () => {
    const claim = await createClaim(users.emp1, { amount: 2500 });
    const mgr = await loginAs(users.mgr1);
    await mgr.patch(`/api/manager/claims/${claim.id}/approve`).send({ note: 'Thanks' });

    const n = (await notificationsOf(users.emp1)).find((x) => x.type === 'CLAIM_APPROVED');
    expect(n.title).toBe('Expense Claim Approved');
    expect(n.message).toBe('Your expense claim of ₹2,500.00 has been approved by Manager One.');
    expect(n.link).toBe(`/employee/claims/${claim.id}`);

    await processOutbox();
    const mail = mailer.to('emp1@test.local').find((m) => /approved/.test(m.subject));
    expect(mail.html).toContain('Manager One');
    expect(mail.html).toContain(`/employee/claims/${claim.id}`);
  });

  it('rejection: includes the manager’s reason', async () => {
    const claim = await createClaim(users.emp1, { amount: 900 });
    const mgr = await loginAs(users.mgr1);
    await mgr.patch(`/api/manager/claims/${claim.id}/reject`).send({ note: 'Missing receipt' });

    const n = (await notificationsOf(users.emp1)).find((x) => x.type === 'CLAIM_REJECTED');
    expect(n.title).toBe('Expense Claim Rejected');
    expect(n.message).toBe('Your expense claim of ₹900.00 has been rejected. Reason: Missing receipt');

    await processOutbox();
    const mail = mailer.to('emp1@test.local').find((m) => /rejected/.test(m.subject));
    expect(mail.html).toContain('Missing receipt');
  });

  it('employees are never notified about other employees’ claims', async () => {
    const claim = await createClaim(users.emp2);
    await (await loginAs(users.mgr1)).patch(`/api/manager/claims/${claim.id}/approve`);
    expect(await notificationsOf(users.emp1)).toHaveLength(0);
    expect(await notificationsOf(users.emp3)).toHaveLength(0);
  });
});

describe('Manager notifications', () => {
  it('new claim from an assigned employee goes to their manager only', async () => {
    const claim = await submitClaim(await loginAs(users.emp1), '750');
    const [n] = await notificationsOf(users.mgr1);
    expect(n).toMatchObject({ type: 'NEW_CLAIM_TO_REVIEW', title: 'New Expense Claim to Review', link: `/manager/claims/${claim.id}` });
    expect(n.message).toBe('Employee One submitted an expense claim of ₹750.00.');
    expect(await notificationsOf(users.mgr2)).toHaveLength(0);
  });

  it('assigning a new employee notifies that manager', async () => {
    const admin = await loginAs(users.admin);
    await admin.post('/api/admin/users').send({ name: 'Kiran Rao', email: 'kiran@test.local', role: 'EMPLOYEE', managerId: users.mgr2.id });
    const [n] = await notificationsOf(users.mgr2);
    expect(n).toMatchObject({ type: 'EMPLOYEE_ASSIGNED', title: 'New Employee Assigned', message: 'Kiran Rao has been assigned to you.', link: '/manager/team' });
    expect(await notificationsOf(users.mgr1)).toHaveLength(0);
  });

  it('after reassignment, only the new manager hears about claims', async () => {
    const admin = await loginAs(users.admin);
    await createClaim(users.emp1); // pending claim moves with the employee
    const res = await admin.put(`/api/admin/users/${users.emp1.id}`).send({ managerId: users.mgr2.id });
    expect(res.status).toBe(200);

    const assigned = (await notificationsOf(users.mgr2)).find((n) => n.type === 'EMPLOYEE_ASSIGNED');
    expect(assigned.message).toBe('Employee One has been assigned to you. 1 pending claim(s) were moved to you.');

    await submitClaim(await loginAs(users.emp1));
    expect((await notificationsOf(users.mgr2)).filter((n) => n.type === 'NEW_CLAIM_TO_REVIEW')).toHaveLength(1);
    expect((await notificationsOf(users.mgr1)).filter((n) => n.type === 'NEW_CLAIM_TO_REVIEW')).toHaveLength(0);
  });

  it('manager team endpoint lists only their own employees', async () => {
    const res = await (await loginAs(users.mgr1)).get('/api/manager/team');
    expect(res.body.data.map((u) => u.email).sort()).toEqual(['emp1@test.local', 'emp2@test.local']);
  });
});

describe('Admin notifications', () => {
  async function inviteAndActivate(role, email, managerId = null) {
    const admin = await loginAs(users.admin);
    await admin.post('/api/admin/users').send({ name: `New ${role}`, email, role, managerId });
    const token = invitationTokenFor(email);
    const res = await request(app).post('/api/invitations/accept').send({ token, password: 'Welcome123', confirmPassword: 'Welcome123' });
    expect(res.status).toBe(200);
    return prisma.user.findUnique({ where: { email } });
  }

  it('employee activation notifies admins (in-app + email)', async () => {
    const user = await inviteAndActivate('EMPLOYEE', 'newemp@test.local', users.mgr1.id);
    const n = (await notificationsOf(users.admin)).find((x) => x.type === 'USER_ACTIVATED');
    expect(n).toMatchObject({ title: 'New Employee Activated', message: 'New EMPLOYEE has activated their account.', link: `/admin/users/${user.id}/edit` });
    await processOutbox();
    expect(mailer.to('admin@test.local').some((m) => /New employee activated/.test(m.subject))).toBe(true);
  });

  it('manager activation notifies admins', async () => {
    await inviteAndActivate('MANAGER', 'newmgr@test.local');
    const n = (await notificationsOf(users.admin)).find((x) => x.type === 'USER_ACTIVATED');
    expect(n.title).toBe('New Manager Activated');
  });

  it('activation is announced only once even if the event is processed twice', async () => {
    const user = await inviteAndActivate('MANAGER', 'newmgr@test.local');
    await events.userActivated(user.id); // replay the same event
    await processOutbox();
    expect((await notificationsOf(users.admin)).filter((n) => n.type === 'USER_ACTIVATED')).toHaveLength(1);
    expect(mailer.to('admin@test.local').filter((m) => /activated/.test(m.subject))).toHaveLength(1);
  });

  it('admins are not notified about ordinary claim submissions', async () => {
    await submitClaim(await loginAs(users.emp1));
    expect(await notificationsOf(users.admin)).toHaveLength(0);
  });
});

describe('Email delivery reliability', () => {
  it('an email failure does not undo an approval; the email is retried later', async () => {
    const claim = await createClaim(users.emp1);
    mailer.fail = true;
    const res = await (await loginAs(users.mgr1)).patch(`/api/manager/claims/${claim.id}/approve`);
    expect(res.status).toBe(200);
    expect((await prisma.expenseClaim.findUnique({ where: { id: claim.id } })).status).toBe('APPROVED');
    expect((await notificationsOf(users.emp1)).some((n) => n.type === 'CLAIM_APPROVED')).toBe(true);

    await processOutbox();
    const row = await prisma.emailOutbox.findFirst({ where: { toEmail: 'emp1@test.local' } });
    expect(row).toMatchObject({ status: 'PENDING', attempts: 1, lastError: 'Email server rejected the login (check the Gmail App Password)' });

    // SMTP recovers; the retry is due.
    mailer.fail = false;
    await prisma.emailOutbox.update({ where: { id: row.id }, data: { nextAttemptAt: new Date() } });
    await processOutbox();
    expect((await prisma.emailOutbox.findUnique({ where: { id: row.id } })).status).toBe('SENT');
    expect(mailer.to('emp1@test.local')).toHaveLength(1);
  });

  it('after the final failed attempt, admins get an in-app warning', async () => {
    await createClaim(users.emp1).then((c) => events.claimSubmitted(c.id));
    mailer.fail = true;
    await prisma.emailOutbox.updateMany({ data: { attempts: 4 } }); // next attempt is the 5th (last)
    await processOutbox();
    const failed = await prisma.emailOutbox.findMany({ where: { status: 'FAILED' } });
    expect(failed.length).toBeGreaterThan(0);
    const warning = (await notificationsOf(users.admin)).find((n) => n.title === 'Email Delivery Failed');
    expect(warning.type).toBe('SYSTEM_WARNING');
  });

  it('the same event never sends duplicate notifications or emails', async () => {
    const claim = await createClaim(users.emp1);
    await events.claimSubmitted(claim.id);
    await events.claimSubmitted(claim.id);
    await Promise.all([processOutbox(), processOutbox()]); // concurrent workers
    expect(await notificationsOf(users.emp1)).toHaveLength(1);
    expect(await notificationsOf(users.mgr1)).toHaveLength(1);
    expect(mailer.to('emp1@test.local')).toHaveLength(1);
    expect(mailer.to('mgr1@test.local')).toHaveLength(1);
  });
});

describe('Notification API', () => {
  async function seedNotifications() {
    const emp = await loginAs(users.emp1);
    await submitClaim(emp);
    await submitClaim(emp);
    await submitClaim(await loginAs(users.emp2));
    return emp;
  }

  it('lists own notifications with pagination, filters and unread count', async () => {
    const emp = await seedNotifications();
    const res = await emp.get('/api/notifications?page=1&pageSize=1');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.pagination).toMatchObject({ total: 2, totalPages: 2 });
    expect(res.body.data.unreadCount).toBe(2);
    expect(res.body.data.items[0]).not.toHaveProperty('eventKey');

    expect((await emp.get('/api/notifications/unread-count')).body.data).toEqual({ count: 2 });
  });

  it('marks one / all as read and deletes', async () => {
    const emp = await seedNotifications();
    const [first, second] = (await emp.get('/api/notifications')).body.data.items;

    const read = await emp.patch(`/api/notifications/${first.id}/read`);
    expect(read.body.data).toMatchObject({ isRead: true });
    expect(read.body.data.readAt).toBeTruthy();
    expect((await emp.get('/api/notifications?status=unread')).body.data.items.map((n) => n.id)).toEqual([second.id]);
    expect((await emp.get('/api/notifications?status=read')).body.data.items.map((n) => n.id)).toEqual([first.id]);

    expect((await emp.patch('/api/notifications/mark-all-read')).body.data).toEqual({ updated: 1 });
    expect((await emp.get('/api/notifications/unread-count')).body.data.count).toBe(0);

    expect((await emp.delete(`/api/notifications/${first.id}`)).status).toBe(200);
    expect((await emp.get('/api/notifications')).body.data.items).toHaveLength(1);
  });

  it('users cannot read, mark or delete other users’ notifications', async () => {
    await seedNotifications();
    const emp2Notification = (await notificationsOf(users.emp2))[0];
    const mgr1Notification = (await notificationsOf(users.mgr1))[0];

    const emp1 = await loginAs(users.emp1);
    expect((await emp1.get('/api/notifications')).body.data.items.every((n) => n.id !== emp2Notification.id)).toBe(true);
    expect((await emp1.patch(`/api/notifications/${emp2Notification.id}/read`)).status).toBe(404);
    expect((await emp1.delete(`/api/notifications/${emp2Notification.id}`)).status).toBe(404);

    const mgr2 = await loginAs(users.mgr2);
    expect((await mgr2.patch(`/api/notifications/${mgr1Notification.id}/read`)).status).toBe(404);
    expect((await mgr2.get('/api/notifications')).body.data.items).toHaveLength(0);

    // Untouched
    expect((await prisma.notification.findUnique({ where: { id: emp2Notification.id } })).isRead).toBe(false);
    expect(await prisma.notification.findUnique({ where: { id: emp2Notification.id } })).not.toBeNull();
  });

  it('unauthenticated users cannot access notifications', async () => {
    expect((await request(app).get('/api/notifications')).status).toBe(401);
    expect((await request(app).get('/api/notifications/unread-count')).status).toBe(401);
    expect((await request(app).patch('/api/notifications/mark-all-read')).status).toBe(401);
    expect((await request(app).delete('/api/notifications/1')).status).toBe(401);
  });
});
