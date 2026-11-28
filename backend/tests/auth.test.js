import jwt from 'jsonwebtoken';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { PASSWORD, app, createUsers, loginAs, prisma, request, resetDatabase } from './helpers.js';

let users;

beforeEach(async () => {
  await resetDatabase();
  users = await createUsers();
});

afterAll(() => prisma.$disconnect());

describe('POST /api/auth/login', () => {
  it('logs in with valid credentials, sets an httpOnly cookie and hides the password hash', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'EMP1@test.local', password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({ email: 'emp1@test.local', role: 'EMPLOYEE' });
    expect(res.body.data.user.password).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('$2b$');

    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/^ers_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
  });

  it('rejects an invalid password with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'emp1@test.local', password: 'wrong-password1' });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, error: { message: 'Invalid email or password' } });
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('rejects an unknown email with the same 401 message', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'nobody@test.local', password: PASSWORD });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  it('validates the request body', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.details.map((d) => d.field)).toEqual(expect.arrayContaining(['email', 'password']));
  });
});

describe('Protected routes', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Authentication required');
  });

  it('returns the current user with a valid session', async () => {
    const agent = await loginAs(users.mgr1);
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ id: users.mgr1.id, role: 'MANAGER' });
    expect(res.body.data.user.password).toBeUndefined();
  });

  it('accepts a valid Bearer token', async () => {
    const token = jwt.sign({ sub: String(users.admin.id) }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('rejects an expired token', async () => {
    const token = jwt.sign(
      { sub: String(users.emp1.id), exp: Math.floor(Date.now() / 1000) - 60 },
      process.env.JWT_SECRET,
    );
    const res = await request(app).get('/api/claims/my').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/expired/i);
  });

  it('rejects a token signed with a different secret', async () => {
    const token = jwt.sign({ sub: String(users.admin.id) }, 'some-other-secret-that-is-long-enough-1234567890');
    const res = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid authentication token');
  });

  it('rejects a malformed token', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'ers_token=garbage.token.value');
    expect(res.status).toBe(401);
  });

  it('uses the role stored in the database, not the role inside the token', async () => {
    const token = jwt.sign({ sub: String(users.emp1.id), role: 'ADMIN' }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const res = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('logs out by clearing the cookie', async () => {
    const agent = await loginAs(users.emp1);
    const out = await agent.post('/api/auth/logout');
    expect(out.status).toBe(200);
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns 404 JSON for unknown API routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('sends security headers (helmet)', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
