import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { setStorageForTesting } from '../src/services/file.service.js';
import {
  describeEmailError,
  parseSender,
  sendMail,
  setTransportForTesting,
  verifyEmailConnection,
} from '../src/services/email/transport.js';
import { PDF_BYTES, createUsers, loginAs, mailer, prisma, resetDatabase, yesterday } from './helpers.js';

const uploadDir = path.resolve(import.meta.dirname, '.uploads');

/** In-memory stand-in for a private Supabase Storage bucket. */
const fakeBucket = {
  files: new Map(),
  failUpload: false,
  async upload(key, body, options) {
    if (this.failUpload) return { error: { message: 'bucket not found' } };
    this.files.set(key, { body: Buffer.from(body), contentType: options.contentType });
    return { data: { path: key }, error: null };
  },
  async download(key) {
    const file = this.files.get(key);
    if (!file) return { data: null, error: { message: 'Object not found' } };
    return { data: new Blob([file.body]), error: null };
  },
  async remove(keys) {
    keys.forEach((key) => this.files.delete(key));
    return { data: [], error: null };
  },
};

describe('Receipts in Supabase Storage', () => {
  let users;
  let emp1;

  beforeEach(async () => {
    fakeBucket.files.clear();
    fakeBucket.failUpload = false;
    setStorageForTesting(fakeBucket);
    await resetDatabase();
    users = await createUsers();
    emp1 = await loginAs(users.emp1);
  });

  afterEach(() => setStorageForTesting(null));
  afterAll(() => prisma.$disconnect());

  const submit = (agent, extra = {}) =>
    agent
      .post('/api/claims')
      .field('amount', extra.amount ?? '42')
      .field('date', yesterday())
      .field('category', 'TRAVEL')
      .field('description', 'Taxi with receipt')
      .attach('receipt', PDF_BYTES, { filename: 'taxi.pdf', contentType: 'application/pdf' });

  it('moves the upload to the bucket and leaves no local copy', async () => {
    const res = await submit(emp1);
    expect(res.status).toBe(201);
    const claim = await prisma.expenseClaim.findUnique({ where: { id: res.body.data.id } });

    expect(fakeBucket.files.get(claim.receiptPath)).toMatchObject({ contentType: 'application/pdf' });
    expect(fs.existsSync(path.join(uploadDir, claim.receiptPath))).toBe(false);
  });

  it('serves the receipt from the bucket, still behind the access check', async () => {
    const { body } = await submit(emp1);
    const own = await emp1.get(`/api/claims/${body.data.id}/receipt`);
    expect(own.status).toBe(200);
    expect(own.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(own.body).equals(PDF_BYTES)).toBe(true);

    expect((await (await loginAs(users.emp2)).get(`/api/claims/${body.data.id}/receipt`)).status).toBe(403);
  });

  it('removes the bucket file when the claim itself is invalid', async () => {
    const res = await submit(emp1, { amount: '-5' });
    expect(res.status).toBe(400);
    expect(fakeBucket.files.size).toBe(0);
  });

  it('reports a storage failure without keeping a claim or a local file', async () => {
    fakeBucket.failUpload = true;
    const res = await submit(emp1);
    expect(res.status).toBe(500);
    expect(await prisma.expenseClaim.count()).toBe(0);
    expect(fs.readdirSync(uploadDir).filter((f) => !f.startsWith('.'))).toHaveLength(0);
  });

  it('returns 404 when the bucket file is missing', async () => {
    const { body } = await submit(emp1);
    fakeBucket.files.clear();
    expect((await emp1.get(`/api/claims/${body.data.id}/receipt`)).status).toBe(404);
  });
});

describe('Email through the Brevo API', () => {
  let fetchMock;

  beforeEach(() => {
    setTransportForTesting(null);
    env.brevoApiKey = 'xkeysib-test';
    env.smtp.from = 'ExpenseFlow <sender@example.com>';
    fetchMock = vi.fn(async () => new Response(JSON.stringify({ messageId: '<abc>' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    env.brevoApiKey = '';
    env.smtp.from = '';
    vi.unstubAllGlobals();
    setTransportForTesting(mailer);
  });

  it('sends the message as JSON with the API key header', async () => {
    await sendMail({ to: 'user@example.com', subject: 'Hi', html: '<p>Hi</p>', text: 'Hi' });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(options.method).toBe('POST');
    expect(options.headers['api-key']).toBe('xkeysib-test');
    expect(JSON.parse(options.body)).toEqual({
      sender: { name: 'ExpenseFlow', email: 'sender@example.com' },
      to: [{ email: 'user@example.com' }],
      subject: 'Hi',
      htmlContent: '<p>Hi</p>',
      textContent: 'Hi',
    });
  });

  it('turns API errors into safe messages', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{"code":"unauthorized"}', { status: 401 }));
    const error = await sendMail({ to: 'a@b.com', subject: 's', html: 'h' }).catch((e) => e);
    expect(describeEmailError(error)).toMatch(/BREVO_API_KEY/);

    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    const offline = await sendMail({ to: 'a@b.com', subject: 's', html: 'h' }).catch((e) => e);
    expect(describeEmailError(offline)).toBe('Could not connect to the email server');
  });

  it('verifies the key against Brevo', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 200 }));
    expect(await verifyEmailConnection()).toMatchObject({ configured: true, ok: true });

    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 401 }));
    expect(await verifyEmailConnection()).toMatchObject({ configured: true, ok: false });
  });

  it('parses sender addresses', () => {
    expect(parseSender('"Expense App" <a@b.com>')).toEqual({ name: 'Expense App', email: 'a@b.com' });
    expect(parseSender('a@b.com')).toEqual({ name: env.appName, email: 'a@b.com' });
  });
});
