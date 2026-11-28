import { z } from 'zod';
import { ROLES, optionalEnum, paginationQuery, text } from './common.js';

const email = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .max(254)
  .email('Enter a valid email address');

const password = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

const role = z.enum(ROLES, { errorMap: () => ({ message: 'Role must be ADMIN, EMPLOYEE or MANAGER' }) });

// "" / null => no manager
const managerId = z.preprocess(
  (v) => (v === '' || v === null ? null : v),
  z.coerce.number().int().positive('Invalid manager').nullable().optional(),
);

// No password: the invited user chooses one when accepting the invitation.
export const createUserSchema = z
  .object({
    name: text('Name', { min: 2, max: 100 }),
    email,
    role,
    managerId,
  })
  .refine((data) => data.role !== 'EMPLOYEE' || data.managerId, {
    message: 'Employees must be assigned to a manager',
    path: ['managerId'],
  })
  .refine((data) => data.role === 'EMPLOYEE' || !data.managerId, {
    message: 'Only employees can be assigned to a manager',
    path: ['managerId'],
  });

export const updateUserSchema = z
  .object({
    name: text('Name', { min: 2, max: 100 }).optional(),
    email: email.optional(),
    password: z.preprocess((v) => (v === '' ? undefined : v), password.optional()),
    role: role.optional(),
    managerId,
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Provide at least one field to update',
  });

export const listUsersQuery = paginationQuery.extend({
  role: optionalEnum(ROLES, 'role'),
  status: optionalEnum(['PENDING', 'ACTIVE'], 'status'),
  search: z.string().trim().max(100).optional(),
});

export { password as passwordSchema };
