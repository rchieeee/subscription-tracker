import type {
  BillingCycle,
  RenewalUrgency,
  StorageEngine,
  SubscriptionStatus,
} from '@/lib/types';

export const URGENCY_BADGE_MAP: Record<
  RenewalUrgency,
  { label: string; className: string; dotClassName: string }
> = {
  overdue: {
    label: 'Overdue',
    className: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
    dotClassName: 'bg-rose-600',
  },
  due_today: {
    label: 'Due Today',
    className: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
    dotClassName: 'bg-rose-600',
  },
  due_soon: {
    label: 'Due ≤ 7d',
    className: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200',
    dotClassName: 'bg-amber-500',
  },
  upcoming: {
    label: 'Due ≤ 30d',
    className: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
    dotClassName: 'bg-sky-500',
  },
  scheduled: {
    label: 'Scheduled',
    className: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    dotClassName: 'bg-emerald-500',
  },
  inactive: {
    label: 'Inactive',
    className: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200',
    dotClassName: 'bg-slate-400',
  },
};

export const STATUS_BADGE_MAP: Record<
  SubscriptionStatus,
  { label: string; className: string }
> = {
  active: {
    label: 'Active',
    className: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  },
  trial: {
    label: 'Trial',
    className: 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200',
  },
  paused: {
    label: 'Paused',
    className: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200',
  },
};

export const CYCLE_LABEL_MAP: Record<BillingCycle, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annual: 'Annual',
};

export const CYCLE_SHORT_MAP: Record<BillingCycle, string> = {
  monthly: '/mo',
  quarterly: '/qtr',
  annual: '/yr',
};

export const STORAGE_LABEL_MAP: Record<StorageEngine, string> = {
  sqlite: 'SQLite (Local)',
  supabase: 'Supabase (Postgres)',
  json: 'JSON Store (Local)',
};
