import { z } from 'zod';
import { optionalEnum, paginationQuery } from './common.js';
import { passwordSchema } from './user.validators.js';

// base64url of 32 random bytes = 43 characters.
const token = z
  .string({ required_error: 'Invitation token is missing' })
  .trim()
  .regex(/^[A-Za-z0-9_-]{20,128}$/, 'This invitation link is invalid. Please ask your administrator for a new invitation.');

export const validateInvitationSchema = z.object({ token });

export const acceptInvitationSchema = z
  .object({
    token,
    password: passwordSchema,
    confirmPassword: z.string({ required_error: 'Please confirm your password' }),
  })
  .refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

export const listInvitationsQuery = paginationQuery.extend({
  status: optionalEnum(['pending', 'expired', 'accepted', 'failed', 'all'], 'status'),
});
