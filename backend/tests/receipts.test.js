import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { PDF_BYTES, PNG_BYTES, createUsers, loginAs, prisma, resetDatabase, yesterday } from './helpers.js';

const uploadDir = path.resolve(import.meta.dirname, '.uploads');
let users;
let emp1;

beforeEach(async () => {
  await resetDatabase();
  users = await createUsers();
  emp1 = await loginAs(users.emp1);
});

afterAll(() => prisma.$disconnect());

function submitWithReceipt(agent, buffer, filename, contentType) {
  return agent
    .post('/api/claims')
    .field('amount', '42')
    .field('date', yesterday())
    .field('category', 'TRAVEL')
    .field('description', 'Parking with receipt')
    .attach('receipt', buffer, { filename, contentType });
}

describe('Receipt upload', () => {
  it('stores a PDF receipt under a random server-generated name', async () => {
    const res = await submitWithReceipt(emp1, PDF_BYTES, '../../evil name.pdf', 'application/pdf');
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ hasReceipt: true, receiptMimeType: 'application/pdf' });
    expect(res.body.data.receiptPath).toBeUndefined(); // server path is never exposed

    const claim = await prisma.expenseClaim.findUnique({ where: { id: res.body.data.id } });
    expect(claim.receiptPath).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    expect(fs.existsSync(path.join(uploadDir, claim.receiptPath))).toBe(true);
  });

  it('accepts PNG images', async () => {
    const res = await submitWithReceipt(emp1, PNG_BYTES, 'photo.png', 'image/png');
    expect(res.status).toBe(201);
  });

  it('rejects disallowed file types', async () => {
    const res = await submitWithReceipt(emp1, Buffer.from('MZ...'), 'virus.exe', 'application/x-msdownload');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/JPG, PNG, WEBP or PDF/);
    expect(await prisma.expenseClaim.count()).toBe(0);
  });

  it('rejects a file whose content does not match its declared type', async () => {
    const before = fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir).length : 0;
    const res = await submitWithReceipt(emp1, Buffer.from('not really a pdf'), 'fake.pdf', 'application/pdf');
    expect(res.status).toBe(400);
    expect(fs.readdirSync(uploadDir).length).toBe(before); // file cleaned up
  });

  it('rejects files over the size limit', async () => {
    const big = Buffer.concat([PDF_BYTES, Buffer.alloc(5 * 1024 * 1024 + 10)]);
    const res = await submitWithReceipt(emp1, big, 'big.pdf', 'application/pdf');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/too large/);
  });

  it('removes the uploaded file if the claim itself is invalid', async () => {
    const before = fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir).length : 0;
    const res = await emp1
      .post('/api/claims')
      .field('amount', '-5')
      .field('date', yesterday())
      .field('category', 'TRAVEL')
      .field('description', 'Bad amount')
      .attach('receipt', PDF_BYTES, { filename: 'r.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(400);
    expect(fs.readdirSync(uploadDir).length).toBe(before);
  });
});

describe('Receipt access control', () => {
  let claimId;

  beforeEach(async () => {
    const res = await submitWithReceipt(emp1, PDF_BYTES, 'receipt.pdf', 'application/pdf');
    claimId = res.body.data.id;
  });

  it('the claim owner can preview and download', async () => {
    const preview = await emp1.get(`/api/claims/${claimId}/receipt`);
    expect(preview.status).toBe(200);
    expect(preview.headers['content-type']).toBe('application/pdf');
    expect(preview.headers['content-disposition']).toMatch(/^inline/);

    const download = await emp1.get(`/api/claims/${claimId}/receipt?download=1`);
    expect(download.headers['content-disposition']).toBe('attachment; filename="receipt.pdf"');
  });

  it('the assigned manager and admins can access it', async () => {
    expect((await (await loginAs(users.mgr1)).get(`/api/claims/${claimId}/receipt`)).status).toBe(200);
    expect((await (await loginAs(users.admin)).get(`/api/claims/${claimId}/receipt`)).status).toBe(200);
  });

  it('other employees and unassigned managers are denied', async () => {
    expect((await (await loginAs(users.emp2)).get(`/api/claims/${claimId}/receipt`)).status).toBe(403);
    expect((await (await loginAs(users.mgr2)).get(`/api/claims/${claimId}/receipt`)).status).toBe(403);
  });

  it('anonymous users are denied', async () => {
    const { default: request } = await import('supertest');
    const { default: app } = await import('../src/app.js');
    expect((await request(app).get(`/api/claims/${claimId}/receipt`)).status).toBe(401);
  });

  it('uploads are not served as static files', async () => {
    const claim = await prisma.expenseClaim.findUnique({ where: { id: claimId } });
    expect((await emp1.get(`/uploads/${claim.receiptPath}`)).status).toBe(404);
  });

  it('a stored path containing traversal cannot escape the uploads directory', async () => {
    await prisma.expenseClaim.update({ where: { id: claimId }, data: { receiptPath: '../../package.json' } });
    const res = await emp1.get(`/api/claims/${claimId}/receipt`);
    expect(res.status).toBe(404);
  });
});
