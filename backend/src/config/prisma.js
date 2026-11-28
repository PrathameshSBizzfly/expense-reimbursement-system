import { PrismaClient } from '@prisma/client';

// A single shared Prisma client for the whole application.
export const prisma = new PrismaClient();
