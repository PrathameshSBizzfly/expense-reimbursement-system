import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { hashToken } from '../src/services/invitation.service.js';
import { app, createUsers, invitationTokenFor, loginAs, mailer, prisma, request, resetDatabase } from './helpers.js';

let users;
let admin;

beforeEach(async () => {
  await resetDatabase();
  users = await createUsers();
  admin = await loginAs(users.admin);
});

afterAll(() => prisma.$disconnect());

const NEW_PASSWORD = 'MyNewPass123';

async function inviteEmployee(overrides = {}) {
  const res = await admin.post('/api/admin/users').send({
    name: 'Ananya Singh',
    email: 'ananya@test.local',
    role: 'EMPLOYEE',
    managerId: users.mgr1.id,
    ...overrides,
  });
  expect(res.status).toBe(201);
  return res.body.data;
}

function accept(token, password = NEW_PASSWORD, confirmPassword = password) {
  return request(app).post('/api/invitations/accept').send({ token, password, confirmPassword });
}

describe('Creating an account sends an invitation', () => {
  it('stores only a SHA-256 hash of the token, expiring in 24 hours', async () => {
    const { user } = await inviteEmployee();
    const token = invitationTokenFor('ananya@test.local');
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const invitation = await prisma.invitation.findFirst({ where: { userId: user.id } });
    expect(invitation.tokenHash).toBe(hashToken(token));
    expect(invitation.tokenHash).not.toContain(token);
    const hours = (invitation.expiresAt - invitation.createdAt) / 3_600_000;
    expect(hours).toBeCloseTo(24, 1);

    // The raw token appears nowhere in the database (not even in the email outbox).
    const outbox = await prisma.emailOutbox.findMany();
    expect(JSON.stringify(outbox)).not.toContain(token);
  });

  it('sends a branded invitation email with role, manager and the accept link', async () => {
    await inviteEmployee();
    const [mail] = mailer.to('ananya@test.local');
    expect(mail.subject).toBe('Invitation to Expense Reimbursement System');
    expect(mail.html).toContain('Ananya Singh');
    expect(mail.html).toContain('Employee');
    expect(mail.html).toContain('Manager One');
    expect(mail.html).toContain('Accept Invitation');
    expect(mail.html).toMatch(/http:\/\/localhost:5173\/accept-invitation\?token=/);
    expect(mail.html).toMatch(/expires on/i);
  });

  it('escapes HTML in names so emails cannot be injected', async () => {
    await inviteEmployee({ name: '<b onclick="x()">Evil</b>', email: 'evil@test.local' });
    const [mail] = mailer.to('evil@test.local');
    expect(mail.html).not.toContain('<b onclick');
    expect(mail.html).toContain('&lt;b onclick=&quot;x()&quot;&gt;Evil&lt;/b&gt;');
  });

  it('prevents duplicate email registration', async () => {
    await inviteEmployee();
    const dup = await admin.post('/api/admin/users').send({ name: 'Again', email: 'ANANYA@test.local', role: 'MANAGER' });
    expect(dup.status).toBe(409);
    expect(await prisma.user.count({ where: { email: 'ananya@test.local' } })).toBe(1);
  });

  it('keeps the account (recoverable) and reports honestly when the email fails', async () => {
    mailer.fail = true;
    const res = await admin.post('/api/admin/users').send({ name: 'Ananya Singh', email: 'ananya@test.local', role: 'MANAGER' });
    expect(res.status).toBe(201);
    expect(res.body.data.email).toEqual({ sent: false, reason: 'Email server rejected the login (check the Gmail App Password)' });
    expect(res.body.message).toMatch(/could not be sent/);
    expect(res.body.data.invitation.emailStatus).toBe('FAILED');
    // The raw SMTP error never reaches the client.
    expect(JSON.stringify(res.body)).not.toMatch(/535|secret details/);

    const user = await prisma.user.findUnique({ where: { email: 'ananya@test.local' } });
    expect(user.status).toBe('PENDING');

    // Admins get an in-app warning.
    const warning = await prisma.notification.findFirst({ where: { recipientId: users.admin.id, type: 'SYSTEM_WARNING' } });
    expect(warning.title).toBe('Invitation Email Failed');
    expect(warning.link).toBe('/admin/invitations');
  });
});

describe('Accepting an invitation', () => {
  it('validates the token and shows who is being activated', async () => {
    await inviteEmployee();
    const token = invitationTokenFor('ananya@test.local');
    const res = await request(app).post('/api/invitations/validate').send({ token });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'Ananya Singh', email: 'ananya@test.local', role: 'EMPLOYEE' });
  });

  it('activates the account, hashes the password and allows login', async () => {
    const { user } = await inviteEmployee();
    const token = invitationTokenFor('ananya@test.local');

    const res = await accept(token);
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/activated/);

    const inDb = await prisma.user.findUnique({ where: { id: user.id } });
    expect(inDb.status).toBe('ACTIVE');
    expect(inDb.activatedAt).toBeInstanceOf(Date);
    expect(inDb.password).toMatch(/^\$2[aby]\$/);
    expect(inDb.password).not.toBe(NEW_PASSWORD);
    const invitation = await prisma.invitation.findFirst({ where: { userId: user.id } });
    expect(invitation.usedAt).toBeInstanceOf(Date);

    // Not logged in automatically - no session cookie is set.
    expect(res.headers['set-cookie']).toBeUndefined();

    const login = await request(app).post('/api/auth/login').send({ email: 'ananya@test.local', password: NEW_PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body.data.user).toMatchObject({ role: 'EMPLOYEE', status: 'ACTIVE' });
  });

  it('sends an activation confirmation email', async () => {
    await inviteEmployee();
    await accept(invitationTokenFor('ananya@test.local'));
    const { processOutbox } = await import('./helpers.js');
    await processOutbox();
    expect(mailer.to('ananya@test.local').map((m) => m.subject)).toContain('Your ExpenseFlow account is active');
  });

  it('rejects a reused token', async () => {
    await inviteEmployee();
    const token = invitationTokenFor('ananya@test.local');
    expect((await accept(token)).status).toBe(200);
    const again = await accept(token, 'AnotherPass99');
    expect(again.status).toBe(409);
    expect(again.body.error.message).toMatch(/already been used/);
  });

  it('rejects an expired token', async () => {
    const { user } = await inviteEmployee();
    const token = invitationTokenFor('ananya@test.local');
    await prisma.invitation.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });

    const res = await accept(token);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/expired/);
    expect((await prisma.user.findUnique({ where: { id: user.id } })).status).toBe('PENDING');
  });

  it('rejects unknown and malformed tokens', async () => {
    expect((await accept('A'.repeat(43))).status).toBe(400);
    expect((await accept('../../etc/passwd')).status).toBe(400);
    expect((await request(app).post('/api/invitations/validate').send({})).status).toBe(400);
  });

  it('enforces password rules and matching confirmation', async () => {
    await inviteEmployee();
    const token = invitationTokenFor('ananya@test.local');
    expect((await accept(token, 'short')).status).toBe(400);
    expect((await accept(token, 'onlyletters')).status).toBe(400);
    const mismatch = await accept(token, NEW_PASSWORD, 'Different123');
    expect(mismatch.status).toBe(400);
    expect(mismatch.body.error.message).toBe('Passwords do not match');
  });

  it('handles two simultaneous activations: exactly one succeeds', async () => {
    await inviteEmployee();
    const token = invitationTokenFor('ananya@test.local');
    const results = await Promise.all([accept(token), accept(token, 'OtherPass456')]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('pending users cannot log in or use the API', async () => {
    const { user } = await inviteEmployee();
    const login = await request(app).post('/api/auth/login').send({ email: 'ananya@test.local', password: '' });
    expect(login.status).toBe(400);
    const jwt = (await import('jsonwebtoken')).default;
    const forged = jwt.sign({ sub: String(user.id) }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${forged}`);
    expect(me.status).toBe(401);
  });

  it('admins cannot set a password for a pending user', async () => {
    const { user } = await inviteEmployee();
    const res = await admin.put(`/api/admin/users/${user.id}`).send({ password: 'AdminChose123' });
    expect(res.status).toBe(400);
  });
});

describe('Invitation management (admin)', () => {
  it('resending creates a new token and invalidates the previous one', async () => {
    const { user } = await inviteEmployee();
    const oldToken = invitationTokenFor('ananya@test.local');

    const res = await admin.post(`/api/admin/users/${user.id}/resend-invitation`);
    expect(res.status).toBe(200);
    expect(res.body.data.invitation).toMatchObject({ status: 'PENDING', emailStatus: 'SENT' });
    const newToken = invitationTokenFor('ananya@test.local');
    expect(newToken).not.toBe(oldToken);

    // Only one active invitation per user.
    expect(await prisma.invitation.count({ where: { userId: user.id, usedAt: null, revokedAt: null } })).toBe(1);

    const old = await accept(oldToken);
    expect(old.status).toBe(400);
    expect(old.body.error.message).toMatch(/replaced by a newer one/);
    expect((await accept(newToken)).status).toBe(200);
  });

  it('resending revives an expired invitation', async () => {
    const { user } = await inviteEmployee();
    await prisma.invitation.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await admin.get('/api/admin/invitations?status=expired');
    expect(expired.body.data.items.map((i) => i.user.id)).toEqual([user.id]);

    await admin.post(`/api/admin/users/${user.id}/resend-invitation`);
    const pending = await admin.get('/api/admin/invitations?status=pending');
    expect(pending.body.data.items).toHaveLength(1);
    expect(pending.body.data.items[0]).toMatchObject({ status: 'PENDING', user: { email: 'ananya@test.local' } });
    expect(pending.body.data.items[0].sentAt).toBeDefined();
    expect(pending.body.data.items[0].expiresAt).toBeDefined();
  });

  it('cannot resend to an already active user', async () => {
    const res = await admin.post(`/api/admin/users/${users.emp1.id}/resend-invitation`);
    expect(res.status).toBe(409);
  });

  it('lists failed invitations and shows them on the dashboard', async () => {
    mailer.fail = true;
    await inviteEmployee();
    const failed = await admin.get('/api/admin/invitations?status=failed');
    expect(failed.body.data.items).toHaveLength(1);
    expect(failed.body.data.items[0].emailError).toMatch(/Gmail App Password/);
    const dash = await admin.get('/api/admin/dashboard');
    expect(dash.body.data.invitations).toEqual({ pending: 1, expired: 0, failed: 1 });
  });

  it('only admins can manage invitations', async () => {
    const { user } = await inviteEmployee();
    for (const who of [users.mgr1, users.emp1]) {
      const agent = await loginAs(who);
      expect((await agent.get('/api/admin/invitations')).status).toBe(403);
      expect((await agent.post(`/api/admin/users/${user.id}/resend-invitation`)).status).toBe(403);
    }
    expect((await request(app).get('/api/admin/invitations')).status).toBe(401);
  });

  it('reports SMTP connection status to admins without exposing details', async () => {
    const ok = await admin.get('/api/admin/email/status');
    expect(ok.body.data).toEqual({ configured: true, ok: true, message: 'Connected to the email server' });
    mailer.fail = true;
    const bad = await admin.get('/api/admin/email/status');
    expect(bad.body.data.ok).toBe(false);
    expect(bad.body.data.message).toMatch(/rejected the login/);
  });
});
