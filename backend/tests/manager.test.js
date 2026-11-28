import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createClaim, createUsers, loginAs, prisma, resetDatabase } from './helpers.js';

let users;
let mgr1;

beforeEach(async () => {
  await resetDatabase();
  users = await createUsers();
  mgr1 = await loginAs(users.mgr1);
});

afterAll(() => prisma.$disconnect());

describe('Viewing assigned claims', () => {
  it('lists only claims assigned to the manager', async () => {
    await createClaim(users.emp1);
    await createClaim(users.emp2);
    await createClaim(users.emp3); // assigned to mgr2

    const res = await mgr1.get('/api/manager/claims');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.items.every((c) => c.managerId === users.mgr1.id)).toBe(true);
    expect(res.body.data.items[0].employee.name).toBeDefined();
  });

  it('pending queue filter returns only SUBMITTED claims', async () => {
    await createClaim(users.emp1);
    await createClaim(users.emp1, { status: 'APPROVED' });
    const res = await mgr1.get('/api/manager/claims?status=SUBMITTED');
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].status).toBe('SUBMITTED');
  });

  it('views full details of an assigned claim', async () => {
    const claim = await createClaim(users.emp1);
    const res = await mgr1.get(`/api/manager/claims/${claim.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: claim.id, employee: { name: 'Employee One' }, description: 'Taxi to the airport' });
  });

  it('cannot view a claim assigned to another manager', async () => {
    const claim = await createClaim(users.emp3);
    expect((await mgr1.get(`/api/manager/claims/${claim.id}`)).status).toBe(403);
    expect((await mgr1.get(`/api/claims/${claim.id}`)).status).toBe(403);
  });

  it('manager dashboard summarises assigned claims only', async () => {
    await createClaim(users.emp1, { amount: 10 });
    await createClaim(users.emp2, { amount: 20, status: 'APPROVED' });
    await createClaim(users.emp3, { amount: 500 });
    const res = await mgr1.get('/api/manager/dashboard');
    expect(res.body.data.summary).toMatchObject({ totalSubmittedAmount: 30, totalApprovedAmount: 20, pendingCount: 1, rejectedCount: 0 });
    expect(res.body.data.teamSize).toBe(2);
  });
});

describe('Approving and rejecting', () => {
  it('approves a claim and records the review atomically', async () => {
    const claim = await createClaim(users.emp1);
    const res = await mgr1.patch(`/api/manager/claims/${claim.id}/approve`).send({ note: 'Looks good' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('APPROVED');
    expect(res.body.data.review).toMatchObject({ decision: 'APPROVED', note: 'Looks good', reviewerId: users.mgr1.id });

    const review = await prisma.review.findUnique({ where: { claimId: claim.id } });
    expect(review.decision).toBe('APPROVED');
  });

  it('rejects a claim without a note', async () => {
    const claim = await createClaim(users.emp2);
    const res = await mgr1.patch(`/api/manager/claims/${claim.id}/reject`);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('REJECTED');
    expect(res.body.data.review.note).toBeNull();
  });

  it('cannot review a claim that is not assigned to them', async () => {
    const claim = await createClaim(users.emp3);
    const res = await mgr1.patch(`/api/manager/claims/${claim.id}/approve`);
    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe('You are not assigned to review this claim');
    const after = await prisma.expenseClaim.findUnique({ where: { id: claim.id } });
    expect(after.status).toBe('SUBMITTED');
    expect(await prisma.review.count()).toBe(0);
  });

  it('cannot approve a claim twice or reject an approved claim', async () => {
    const claim = await createClaim(users.emp1);
    expect((await mgr1.patch(`/api/manager/claims/${claim.id}/approve`)).status).toBe(200);

    const again = await mgr1.patch(`/api/manager/claims/${claim.id}/approve`);
    expect(again.status).toBe(409);
    expect(again.body.error.message).toBe('This claim has already been reviewed');

    expect((await mgr1.patch(`/api/manager/claims/${claim.id}/reject`)).status).toBe(409);
    expect(await prisma.review.count({ where: { claimId: claim.id } })).toBe(1);
  });

  it('handles two simultaneous decisions: exactly one wins', async () => {
    const claim = await createClaim(users.emp1);
    const results = await Promise.all([
      mgr1.patch(`/api/manager/claims/${claim.id}/approve`),
      mgr1.patch(`/api/manager/claims/${claim.id}/reject`),
    ]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 409]);
    expect(await prisma.review.count({ where: { claimId: claim.id } })).toBe(1);
  });

  it('cannot review their own claim (even if somehow assigned to themselves)', async () => {
    const claim = await prisma.expenseClaim.create({
      data: { employeeId: users.mgr1.id, managerId: users.mgr1.id, amount: 5, category: 'OTHER', date: new Date('2026-01-01'), description: 'Self' },
    });
    const res = await mgr1.patch(`/api/manager/claims/${claim.id}/approve`);
    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe('You cannot review your own claim');
  });

  it('validates the review note length', async () => {
    const claim = await createClaim(users.emp1);
    const res = await mgr1.patch(`/api/manager/claims/${claim.id}/approve`).send({ note: 'x'.repeat(501) });
    expect(res.status).toBe(400);
  });

  it('admins cannot use manager review endpoints', async () => {
    const admin = await loginAs(users.admin);
    const claim = await createClaim(users.emp1);
    expect((await admin.patch(`/api/manager/claims/${claim.id}/approve`)).status).toBe(403);
  });
});

describe('Review history', () => {
  it('lists claims reviewed by this manager', async () => {
    const a = await createClaim(users.emp1);
    const b = await createClaim(users.emp2);
    await createClaim(users.emp1); // still pending
    await mgr1.patch(`/api/manager/claims/${a.id}/approve`);
    await mgr1.patch(`/api/manager/claims/${b.id}/reject`).send({ note: 'No receipt' });

    const res = await mgr1.get('/api/manager/history');
    expect(res.status).toBe(200);
    expect(res.body.data.items.map((c) => c.id).sort()).toEqual([a.id, b.id].sort());

    const mgr2 = await loginAs(users.mgr2);
    expect((await mgr2.get('/api/manager/history')).body.data.items).toHaveLength(0);
  });
});
