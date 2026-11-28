import { z } from 'zod';
import { CATEGORIES, CLAIM_STATUSES, optionalEnum, paginationQuery, text } from './common.js';

const amount = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim() : v),
  z
    .union([z.string(), z.number()], { required_error: 'Amount is required' })
    .refine((v) => v !== '', 'Amount is required')
    .refine((v) => /^-?\d+(\.\d{1,2})?$/.test(String(v)), 'Amount must be a number with at most 2 decimal places')
    .transform(Number)
    .pipe(
      z
        .number()
        .positive('Amount must be greater than zero')
        .max(1_000_000, 'Amount cannot exceed 1,000,000'),
    ),
);

function todayUTC() {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

const expenseDate = z
  .string({ required_error: 'Date is required' })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Date is not a valid calendar date')
  .refine((value) => new Date(`${value}T00:00:00.000Z`).getTime() <= todayUTC(), 'Date cannot be in the future')
  .refine((value) => value >= '2000-01-01', 'Date is too far in the past')
  .transform((value) => new Date(`${value}T00:00:00.000Z`));

const category = z.enum(CATEGORIES, {
  errorMap: () => ({ message: 'Select a valid category' }),
});

export const claimBodySchema = z.object({
  amount,
  date: expenseDate,
  category,
  description: text('Description', { min: 3, max: 1000 }),
});

export const claimListQuery = paginationQuery.extend({
  status: optionalEnum(CLAIM_STATUSES, 'status'),
  search: z.string().trim().max(100).optional(),
});

export const reviewBodySchema = z.object({
  note: z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    text('Review note', { max: 500 }).optional(),
  ),
});

export const receiptQuery = z.object({
  download: z.enum(['0', '1', 'true', 'false']).optional(),
});
