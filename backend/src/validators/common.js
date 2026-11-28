import { z } from 'zod';
import { cleanText } from '../utils/sanitize.js';

export const ROLES = ['ADMIN', 'EMPLOYEE', 'MANAGER'];
export const CLAIM_STATUSES = ['SUBMITTED', 'APPROVED', 'REJECTED'];
export const CATEGORIES = [
  'TRAVEL',
  'MEALS',
  'ACCOMMODATION',
  'TRANSPORT',
  'OFFICE_SUPPLIES',
  'SOFTWARE',
  'TRAINING',
  'OTHER',
];

/** A trimmed string with control characters removed. */
export const text = (label, { min = 1, max = 255 } = {}) =>
  z
    .string({ required_error: `${label} is required`, invalid_type_error: `${label} must be text` })
    .transform(cleanText)
    .pipe(
      z
        .string()
        .min(min, min <= 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
        .max(max, `${label} must be at most ${max} characters`),
    );

export const idParam = z.object({
  id: z.coerce
    .number({ invalid_type_error: 'ID must be a number' })
    .int('ID must be a whole number')
    .positive('ID must be positive'),
});

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

// Empty strings in query strings mean "no filter".
export const optionalEnum = (values, label) =>
  z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.enum(values, { errorMap: () => ({ message: `Invalid ${label}` }) }).optional(),
  );
