/**
 * Seeds LOCAL DEVELOPMENT data: 1 admin, 2 managers, 3 employees and a few sample claims.
 * Safe to run more than once (users are upserted, sample claims are only added once).
 * These credentials are for local development only - never use them in production.
 */
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEV_PASSWORD = 'Password@123';

const SEED_USERS = {
  admin: { name: 'Rajesh Kumar', email: 'admin@expense.local', role: 'ADMIN' },
  manager1: { name: 'Priya Sharma', email: 'manager1@expense.local', role: 'MANAGER' },
  manager2: { name: 'Amit Patel', email: 'manager2@expense.local', role: 'MANAGER' },
  employee1: { name: 'Rahul Verma', email: 'employee1@expense.local', role: 'EMPLOYEE', manager: 'manager1' },
  employee2: { name: 'Sneha Iyer', email: 'employee2@expense.local', role: 'EMPLOYEE', manager: 'manager1' },
  employee3: { name: 'Arjun Reddy', email: 'employee3@expense.local', role: 'EMPLOYEE', manager: 'manager2' },
};

async function upsertUser({ name, email, role }, passwordHash, managerId = null) {
  return prisma.user.upsert({
    where: { email },
    update: { name, role, managerId, status: 'ACTIVE' },
    create: { name, email, role, managerId, password: passwordHash, status: 'ACTIVE', activatedAt: new Date() },
  });
}

function daysAgo(n) {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() - n));
}

async function seed({ withSampleClaims = true } = {}) {
  const passwordHash = await bcrypt.hash(DEV_PASSWORD, 10);
  const users = {};

  for (const key of ['admin', 'manager1', 'manager2']) {
    users[key] = await upsertUser(SEED_USERS[key], passwordHash);
  }
  for (const key of ['employee1', 'employee2', 'employee3']) {
    const def = SEED_USERS[key];
    users[key] = await upsertUser(def, passwordHash, users[def.manager].id);
  }

  if (withSampleClaims && (await prisma.expenseClaim.count()) === 0) {
    const { employee1, employee2, employee3, manager1, manager2 } = users;

    await prisma.expenseClaim.createMany({
      data: [
        { employeeId: employee1.id, managerId: manager1.id, amount: 245.5, category: 'TRAVEL', date: daysAgo(12), description: 'Train tickets for client visit in Mumbai' },
        { employeeId: employee1.id, managerId: manager1.id, amount: 62.3, category: 'MEALS', date: daysAgo(5), description: 'Team lunch with new client stakeholders' },
        { employeeId: employee2.id, managerId: manager1.id, amount: 129.99, category: 'SOFTWARE', date: daysAgo(3), description: 'Annual licence for diagram software' },
        { employeeId: employee3.id, managerId: manager2.id, amount: 410, category: 'ACCOMMODATION', date: daysAgo(20), description: 'Two nights hotel stay for regional conference' },
      ],
    });

    // One approved and one rejected example, each with its review record.
    const approved = await prisma.expenseClaim.create({
      data: { employeeId: employee2.id, managerId: manager1.id, amount: 35.75, category: 'OFFICE_SUPPLIES', date: daysAgo(30), description: 'Notebooks and pens for workshop', status: 'APPROVED' },
    });
    await prisma.review.create({ data: { claimId: approved.id, reviewerId: manager1.id, decision: 'APPROVED', note: 'Approved - within budget.' } });

    const rejected = await prisma.expenseClaim.create({
      data: { employeeId: employee3.id, managerId: manager2.id, amount: 89, category: 'OTHER', date: daysAgo(25), description: 'Personal phone accessories', status: 'REJECTED' },
    });
    await prisma.review.create({ data: { claimId: rejected.id, reviewerId: manager2.id, decision: 'REJECTED', note: 'Personal items are not reimbursable.' } });
  }

  return users;
}

seed()
  .then(() => console.log(`Seed complete. Development password for all users: ${DEV_PASSWORD}`))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
