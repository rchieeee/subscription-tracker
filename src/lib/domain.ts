import type {
  BillingCycle,
  CategorySpendItem,
  Currency,
  DashboardSummary,
  RenewalUrgency,
  Subscription,
  SubscriptionCategory,
  SubscriptionStatus,
  SubscriptionWithMetrics,
} from './types';

/**
 * Static simulated FX conversion rates to USD for cross-currency summary normalization.
 * No live external FX API calls are used in this standalone prototype.
 */
export const SYNTHETIC_FX_TO_USD: Record<Currency, number> = {
  USD: 1.0,
  EUR: 1.08,
  GBP: 1.27,
  INR: 0.012,
};

const MS_PER_DAY = 86_400_000;

function parseIsoUtcParts(isoDate: string): { year: number; month: number; day: number } {
  const [y, m, d] = isoDate.split('-').map(Number);
  return { year: y, month: m, day: d };
}

function toUtcTimestamp(isoDate: string): number {
  const { year, month, day } = parseIsoUtcParts(isoDate);
  return Date.UTC(year, month - 1, day);
}

export function formatIsoUtcDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayIsoDate(now: Date = new Date()): string {
  return formatIsoUtcDate(now);
}

export function addDaysToIsoDate(isoDate: string, deltaDays: number): string {
  const baseMs = toUtcTimestamp(isoDate);
  return formatIsoUtcDate(new Date(baseMs + deltaDays * MS_PER_DAY));
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const fromMs = toUtcTimestamp(fromIso);
  const toMs = toUtcTimestamp(toIso);
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Advances a renewal date by 1 billing period (1, 3, or 12 months) while
 * safely clamping end-of-month dates (e.g., Jan 31 -> Feb 28 / Feb 29).
 */
export function advanceRenewalDate(currentIso: string, cycle: BillingCycle): string {
  const { year, month, day } = parseIsoUtcParts(currentIso);
  const monthsToAdd = cycle === 'monthly' ? 1 : cycle === 'quarterly' ? 3 : 12;

  const totalMonths = year * 12 + (month - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = totalMonths % 12;
  const maxDayInTargetMonth = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDayInTargetMonth);

  return formatIsoUtcDate(new Date(Date.UTC(targetYear, targetMonthIndex, clampedDay)));
}

function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function calculateNormalizedSpend(
  cost: number,
  cycle: BillingCycle
): { monthly: number; annual: number } {
  if (cycle === 'monthly') {
    return { monthly: roundMoney(cost), annual: roundMoney(cost * 12) };
  }
  if (cycle === 'quarterly') {
    return { monthly: roundMoney(cost / 3), annual: roundMoney(cost * 4) };
  }
  return { monthly: roundMoney(cost / 12), annual: roundMoney(cost) };
}

export function classifyUrgency(
  daysUntilRenewal: number,
  status: SubscriptionStatus
): RenewalUrgency {
  if (status === 'paused' || status === 'cancelled') {
    return 'inactive';
  }
  if (daysUntilRenewal < 0) {
    return 'overdue';
  }
  if (daysUntilRenewal === 0) {
    return 'due_today';
  }
  if (daysUntilRenewal <= 7) {
    return 'due_soon';
  }
  if (daysUntilRenewal <= 30) {
    return 'upcoming';
  }
  return 'scheduled';
}

export function enrichSubscription(
  sub: Subscription,
  todayIso: string = getTodayIsoDate()
): SubscriptionWithMetrics {
  const { monthly, annual } = calculateNormalizedSpend(sub.cost, sub.billingCycle);
  const fxRate = SYNTHETIC_FX_TO_USD[sub.currency];
  const daysUntilRenewal = diffDaysIso(todayIso, sub.renewalDate);
  const urgency = classifyUrgency(daysUntilRenewal, sub.status);

  return {
    ...sub,
    monthlyCost: monthly,
    annualCost: annual,
    monthlyCostUsd: roundMoney(monthly * fxRate),
    annualCostUsd: roundMoney(annual * fxRate),
    daysUntilRenewal,
    urgency,
  };
}

export function computeSummary(items: SubscriptionWithMetrics[]): DashboardSummary {
  let activeCount = 0;
  let trialCount = 0;
  let pausedCount = 0;
  let cancelledCount = 0;
  let totalSeats = 0;
  let monthlySpendUsd = 0;
  let annualSpendUsd = 0;
  let overdueCount = 0;
  let dueWithin7DaysCount = 0;
  let dueWithin30DaysCount = 0;
  let renewing30DaysSpendUsd = 0;

  const categoryMap = new Map<
    SubscriptionCategory,
    { monthlySpendUsd: number; count: number }
  >();

  for (const item of items) {
    if (item.status === 'active') activeCount += 1;
    else if (item.status === 'trial') trialCount += 1;
    else if (item.status === 'paused') pausedCount += 1;
    else if (item.status === 'cancelled') cancelledCount += 1;

    const isBillableStatus = item.status === 'active' || item.status === 'trial';
    if (!isBillableStatus) {
      continue;
    }

    totalSeats += item.seats;
    monthlySpendUsd += item.monthlyCostUsd;
    annualSpendUsd += item.annualCostUsd;

    const existingCat = categoryMap.get(item.category) ?? {
      monthlySpendUsd: 0,
      count: 0,
    };
    categoryMap.set(item.category, {
      monthlySpendUsd: existingCat.monthlySpendUsd + item.monthlyCostUsd,
      count: existingCat.count + 1,
    });

    if (item.daysUntilRenewal < 0) {
      overdueCount += 1;
    } else if (item.daysUntilRenewal <= 7) {
      dueWithin7DaysCount += 1;
    }

    if (item.daysUntilRenewal >= 0 && item.daysUntilRenewal <= 30) {
      dueWithin30DaysCount += 1;
      const fxRate = SYNTHETIC_FX_TO_USD[item.currency];
      renewing30DaysSpendUsd += roundMoney(item.cost * fxRate);
    }
  }

  const roundedMonthlySpend = roundMoney(monthlySpendUsd);
  const categoryBreakdown: CategorySpendItem[] = Array.from(categoryMap.entries())
    .map(([category, stats]) => {
      const catMonthly = roundMoney(stats.monthlySpendUsd);
      const sharePercent =
        roundedMonthlySpend > 0
          ? Math.round((catMonthly / roundedMonthlySpend) * 1000) / 10
          : 0;
      return {
        category,
        monthlySpendUsd: catMonthly,
        count: stats.count,
        sharePercent,
      };
    })
    .sort(
      (a, b) =>
        b.monthlySpendUsd - a.monthlySpendUsd ||
        b.count - a.count ||
        a.category.localeCompare(b.category)
    );

  return {
    totalCount: items.length,
    activeCount,
    trialCount,
    pausedCount,
    cancelledCount,
    totalSeats,
    monthlySpendUsd: roundedMonthlySpend,
    annualSpendUsd: roundMoney(annualSpendUsd),
    overdueCount,
    dueWithin7DaysCount,
    dueWithin30DaysCount,
    renewing30DaysSpendUsd: roundMoney(renewing30DaysSpendUsd),
    categoryBreakdown,
  };
}

export function formatCurrency(amount: number, currency: Currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function splitCurrencyParts(
  amount: number,
  currency: Currency = 'USD'
): { whole: string; fraction: string } {
  const formatted = formatCurrency(amount, currency);
  const dotIndex = formatted.lastIndexOf('.');
  if (dotIndex === -1) {
    return { whole: formatted, fraction: '' };
  }
  return {
    whole: formatted.slice(0, dotIndex),
    fraction: formatted.slice(dotIndex),
  };
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatDisplayDate(isoDate: string): string {
  const { year, month, day } = parseIsoUtcParts(isoDate);
  const monthLabel = SHORT_MONTHS[month - 1] ?? 'Unknown';
  return `${monthLabel} ${day}, ${year}`;
}

export function formatCountdownLabel(daysUntilRenewal: number, status: SubscriptionStatus): string {
  if (status === 'paused') return 'Paused';
  if (status === 'cancelled') return 'Cancelled';
  if (daysUntilRenewal < 0) {
    const overdueDays = Math.abs(daysUntilRenewal);
    return `Overdue by ${overdueDays} ${overdueDays === 1 ? 'day' : 'days'}`;
  }
  if (daysUntilRenewal === 0) return 'Due today';
  if (daysUntilRenewal === 1) return 'Due tomorrow';
  return `In ${daysUntilRenewal} days`;
}

function escapeCsvCell(raw: string | number | boolean): string {
  let str = String(raw);
  // Mitigate spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvExport(items: SubscriptionWithMetrics[]): string {
  const headers = [
    'ID',
    'Software',
    'Vendor',
    'Category',
    'Billing Cycle',
    'Cost',
    'Currency',
    'Normalized Monthly (USD)',
    'Seats',
    'Renewal Date',
    'Days Until Renewal',
    'Urgency',
    'Status',
    'Auto Renew',
    'Department',
    'Owner',
    'Notes',
  ];

  const rows = items.map((item) =>
    [
      item.id,
      item.name,
      item.vendor,
      item.category,
      item.billingCycle,
      item.cost.toFixed(2),
      item.currency,
      item.monthlyCostUsd.toFixed(2),
      item.seats,
      item.renewalDate,
      item.daysUntilRenewal,
      item.urgency,
      item.status,
      item.autoRenew ? 'Yes' : 'No',
      item.department,
      item.ownerName,
      item.notes,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\r\n');
}
