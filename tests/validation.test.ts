import { describe, expect, it } from 'vitest';
import {
  advanceRenewalDate,
  buildCsvExport,
  calculateNormalizedSpend,
  classifyUrgency,
  computeSummary,
  enrichSubscription,
  splitCurrencyParts,
} from '@/lib/domain';
import type { Subscription } from '@/lib/types';
import {
  formatZodErrors,
  isValidCalendarDate,
  parsePositiveIntId,
  subscriptionCreateSchema,
  subscriptionUpdateSchema,
} from '@/lib/validation';

describe('Validation & Domain Logic', () => {
  it('accepts a valid subscription payload and normalizes whitespace & decimals', () => {
    const result = subscriptionCreateSchema.safeParse({
      name: '  Sentry Business  ',
      vendor: '  Functional Software Inc. ',
      category: 'Engineering',
      billingCycle: 'monthly',
      cost: 89.456,
      currency: 'USD',
      seats: 15,
      renewalDate: '2026-12-28',
      status: 'active',
      autoRenew: true,
      department: 'Platform Engineering',
      ownerName: 'Nadia Chen',
      notes: '  Error tracking for core services  ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe('Sentry Business');
      expect(result.data.vendor).toBe('Functional Software Inc.');
      expect(result.data.cost).toBe(89.46);
      expect(result.data.notes).toBe('Error tracking for core services');
    }
  });

  it('rejects empty fields, negative costs, fractional seats, and impossible calendar dates', () => {
    const result = subscriptionCreateSchema.safeParse({
      name: ' ',
      vendor: 'A',
      category: 'Engineering',
      billingCycle: 'monthly',
      cost: -25,
      currency: 'USD',
      seats: 2.5,
      renewalDate: '2026-02-30',
      status: 'active',
      autoRenew: true,
      department: '',
      ownerName: '',
      notes: 'x'.repeat(501),
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = formatZodErrors(result.error);
      expect(errors.name).toBeDefined();
      expect(errors.vendor).toBeDefined();
      expect(errors.cost).toMatch(/negative/i);
      expect(errors.seats).toMatch(/whole number/i);
      expect(errors.renewalDate).toMatch(/valid renewal date/i);
      expect(errors.department).toBeDefined();
      expect(errors.ownerName).toBeDefined();
      expect(errors.notes).toMatch(/500/);
    }
  });

  it('validates calendar boundaries accurately', () => {
    expect(isValidCalendarDate('2028-02-29')).toBe(true); // Leap year
    expect(isValidCalendarDate('2026-02-29')).toBe(false); // Non-leap year
    expect(isValidCalendarDate('2026-13-01')).toBe(false);
    expect(isValidCalendarDate('2019-12-31')).toBe(false);
    expect(isValidCalendarDate('2041-01-01')).toBe(false);
    expect(isValidCalendarDate('2026-12-15')).toBe(true);
  });

  it('prevents partial PATCH updates from overwriting omitted fields with defaults', () => {
    const parsed = subscriptionUpdateSchema.safeParse({ cost: 145 });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({ cost: 145 });
      expect('status' in parsed.data).toBe(false);
      expect('autoRenew' in parsed.data).toBe(false);
      expect('currency' in parsed.data).toBe(false);
      expect('notes' in parsed.data).toBe(false);
    }

    const emptyPatch = subscriptionUpdateSchema.safeParse({});
    expect(emptyPatch.success).toBe(false);
  });

  it('parses strictly positive integer IDs', () => {
    expect(parsePositiveIntId('1')).toBe(1);
    expect(parsePositiveIntId('42')).toBe(42);
    expect(parsePositiveIntId('0')).toBeNull();
    expect(parsePositiveIntId('-5')).toBeNull();
    expect(parsePositiveIntId('12abc')).toBeNull();
    expect(parsePositiveIntId('3.14')).toBeNull();
  });

  it('calculates normalized spend, urgency levels, and end-of-month renewals accurately', () => {
    expect(calculateNormalizedSpend(120, 'monthly')).toEqual({ monthly: 120, annual: 1440 });
    expect(calculateNormalizedSpend(900, 'quarterly')).toEqual({ monthly: 300, annual: 3600 });
    expect(calculateNormalizedSpend(2400, 'annual')).toEqual({ monthly: 200, annual: 2400 });

    expect(advanceRenewalDate('2026-01-31', 'monthly')).toBe('2026-02-28');
    expect(advanceRenewalDate('2028-01-31', 'monthly')).toBe('2028-02-29');
    expect(advanceRenewalDate('2026-11-30', 'quarterly')).toBe('2027-02-28');
    expect(advanceRenewalDate('2026-12-15', 'annual')).toBe('2027-12-15');

    expect(classifyUrgency(-2, 'active')).toBe('overdue');
    expect(classifyUrgency(0, 'active')).toBe('due_today');
    expect(classifyUrgency(7, 'trial')).toBe('due_soon');
    expect(classifyUrgency(30, 'active')).toBe('upcoming');
    expect(classifyUrgency(31, 'active')).toBe('scheduled');
    expect(classifyUrgency(-2, 'cancelled')).toBe('inactive');
  });

  it('computes KPI summary ignoring cancelled/paused spend and neutralizes CSV formula injection', () => {
    const baseRecords: Subscription[] = [
      {
        id: 1,
        name: '=MaliciousTool',
        vendor: 'Acme, Inc.',
        category: 'Engineering',
        billingCycle: 'monthly',
        cost: 100,
        currency: 'USD',
        seats: 10,
        renewalDate: '2026-12-15',
        status: 'active',
        autoRenew: true,
        department: 'Engineering',
        ownerName: 'Nadia Chen',
        notes: 'Quote "check"',
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
      {
        id: 2,
        name: 'Paused Tool',
        vendor: 'Beta Software',
        category: 'Design',
        billingCycle: 'monthly',
        cost: 500,
        currency: 'USD',
        seats: 20,
        renewalDate: '2026-12-13',
        status: 'paused',
        autoRenew: false,
        department: 'Design',
        ownerName: 'Elena Vance',
        notes: '',
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    ];

    const enriched = baseRecords.map((item) => enrichSubscription(item, '2026-12-12'));
    const summary = computeSummary(enriched);

    expect(summary.totalCount).toBe(2);
    expect(summary.activeCount).toBe(1);
    expect(summary.pausedCount).toBe(1);
    expect(summary.totalSeats).toBe(10);
    expect(summary.monthlySpendUsd).toBe(100);
    expect(summary.dueWithin7DaysCount).toBe(1);
    expect(summary.categoryBreakdown).toEqual([
      { category: 'Engineering', monthlySpendUsd: 100, count: 1, sharePercent: 100 },
    ]);
    expect(splitCurrencyParts(1976.7, 'USD')).toEqual({ whole: '$1,976', fraction: '.70' });

    const csv = buildCsvExport(enriched);
    expect(csv).toContain("'=MaliciousTool");
    expect(csv).toContain('"Acme, Inc."');
    expect(csv).toContain('"Quote ""check"""');
  });
});
