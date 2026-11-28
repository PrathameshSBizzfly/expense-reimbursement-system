import bcrypt from 'bcrypt';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

export { app, prisma, request };

export const PASSWORD = 'Password@123';

// Minimal valid file contents for upload tests.
export const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
export const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

export async function resetDatabase() {
  await prisma.review.deleteMany();
  await prisma.expenseClaim.deleteMany();
  await prisma.user.updateMany({ data: { managerId: null } });
  await prisma.user.deleteMany();
}

/** Creates 1 admin, 2 managers and 3 employees (emp1, emp2 -> mgr1; emp3 -> mgr2). */
export async function createUsers() {
  const password = await bcrypt.hash(PASSWORD, 4);
  const make = (name, email, role, managerId = null) =>
    prisma.user.create({ data: { name, email, role, managerId, password } });

  const admin = await make('Test Admin', 'admin@test.local', 'ADMIN');
  const mgr1 = await make('Manager One', 'mgr1@test.local', 'MANAGER');
  const mgr2 = await make('Manager Two', 'mgr2@test.local', 'MANAGER');
  const emp1 = await make('Employee One', 'emp1@test.local', 'EMPLOYEE', mgr1.id);
  const emp2 = await make('Employee Two', 'emp2@test.local', 'EMPLOYEE', mgr1.id);
  const emp3 = await make('Employee Three', 'emp3@test.local', 'EMPLOYEE', mgr2.id);
  return { admin, mgr1, mgr2, emp1, emp2, emp3 };
}

/** Returns a supertest agent that is logged in (keeps the auth cookie). */
export async function loginAs(user) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`Login failed for ${user.email}: ${res.status}`);
  return agent;
}

export function createClaim(employee, overrides = {}) {
  return prisma.expenseClaim.create({
    data: {
      employeeId: employee.id,
      managerId: employee.managerId,
      amount: 100,
      category: 'TRAVEL',
      date: new Date('2026-01-15T00:00:00.000Z'),
      description: 'Taxi to the airport',
      ...overrides,
    },
  });
}

export function yesterday() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
