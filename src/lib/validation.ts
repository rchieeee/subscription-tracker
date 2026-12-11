import { z } from 'zod';
import {
  BILLING_CYCLES,
  CURRENCIES,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_STATUSES,
  WORKSPACE_ROLES,
} from './types';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MIN_YEAR = 2020;
const MAX_YEAR = 2040;

/**
 * Validates strict YYYY-MM-DD calendar date correctness (e.g., rejects 2026-02-30)
 * and restricts dates to a realistic subscription window (2020-2040).
 */
export function isValidCalendarDate(dateStr: string): boolean {
  if (!ISO_DATE_PATTERN.test(dateStr)) {
    return false;
  }

  const [yearRaw, monthRaw, dayRaw] = dateStr.split('-');
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  const day = Number(dayRaw);

  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

const subscriptionBaseShape = {
  name: z
    .string({ required_error: 'Software name is required' })
    .trim()
    .min(2, 'Software name must be at least 2 characters')
    .max(100, 'Software name must be 100 characters or less'),
  vendor: z
    .string({ required_error: 'Vendor name is required' })
    .trim()
    .min(2, 'Vendor name must be at least 2 characters')
    .max(100, 'Vendor name must be 100 characters or less'),
  category: z.enum(SUBSCRIPTION_CATEGORIES, {
    errorMap: () => ({ message: 'Select a valid category' }),
  }),
  billingCycle: z.enum(BILLING_CYCLES, {
    errorMap: () => ({ message: 'Select a valid billing cycle' }),
  }),
  cost: z
    .number({
      required_error: 'Billing cost is required',
      invalid_type_error: 'Cost must be a valid number',
    })
    .finite('Cost must be a finite number')
    .min(0, 'Cost cannot be negative')
    .max(1_000_000, 'Cost exceeds allowed limit ($1,000,000)')
    .transform((value) => Math.round(value * 100) / 100),
  currency: z.enum(CURRENCIES, {
    errorMap: () => ({ message: 'Select a valid currency' }),
  }),
  seats: z
    .number({
      required_error: 'Seat count is required',
      invalid_type_error: 'Seats must be a whole number',
    })
    .int('Seats must be a whole number')
    .min(1, 'At least 1 seat is required')
    .max(10_000, 'Seats cannot exceed 10,000'),
  renewalDate: z
    .string({ required_error: 'Renewal date is required' })
    .trim()
    .refine(
      isValidCalendarDate,
      'Enter a valid renewal date (YYYY-MM-DD between 2020 and 2040)'
    ),
  status: z.enum(SUBSCRIPTION_STATUSES, {
    errorMap: () => ({ message: 'Select a valid subscription status' }),
  }),
  autoRenew: z.boolean({
    invalid_type_error: 'Auto-renew must be true or false',
  }),
  department: z
    .string({ required_error: 'Department is required' })
    .trim()
    .min(2, 'Department must be at least 2 characters')
    .max(60, 'Department must be 60 characters or less'),
  ownerName: z
    .string({ required_error: 'Owner name is required' })
    .trim()
    .min(2, 'Owner name must be at least 2 characters')
    .max(80, 'Owner name must be 80 characters or less'),
  notes: z
    .string({ invalid_type_error: 'Notes must be text' })
    .trim()
    .max(500, 'Notes must be 500 characters or less'),
};

export const subscriptionCreateSchema = z.object({
  ...subscriptionBaseShape,
  currency: subscriptionBaseShape.currency.default('USD'),
  status: subscriptionBaseShape.status.default('active'),
  autoRenew: subscriptionBaseShape.autoRenew.default(true),
  notes: subscriptionBaseShape.notes.optional().default(''),
});

/**
 * Update schema intentionally omits `.default()` values so partial PATCH requests
 * never overwrite existing fields when omitted from the payload.
 */
export const subscriptionUpdateSchema = z
  .object(subscriptionBaseShape)
  .partial()
  .refine((payload) => Object.keys(payload).length > 0, {
    message: 'Provide at least one field to update',
  });

export const roleSwitchSchema = z.object({
  role: z.enum(WORKSPACE_ROLES, {
    errorMap: () => ({ message: 'Role must be admin or viewer' }),
  }),
});

export const resetActionSchema = z.object({
  mode: z.enum(['seed', 'clear'], {
    errorMap: () => ({ message: 'Mode must be seed or clear' }),
  }),
});

export function parsePositiveIntId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) {
    return null;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

export function formatZodErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : '_form';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}
