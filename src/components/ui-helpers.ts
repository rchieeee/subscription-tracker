import type {
  BillingCycle,
  RenewalUrgency,
  StorageEngine,
  SubscriptionCategory,
  SubscriptionStatus,
} from '@/lib/types';

export const URGENCY_META: Record<
  RenewalUrgency,
  { label: string; dotColor: string; textColor: string }
> = {
  overdue: {
    label: 'Overdue',
    dotColor: 'bg-[#BE123C]',
    textColor: 'text-[#BE123C]',
  },
  due_today: {
    label: 'Due today',
    dotColor: 'bg-[#BE123C]',
    textColor: 'text-[#BE123C]',
  },
  due_soon: {
    label: 'Due ≤ 7d',
    dotColor: 'bg-[#B45309]',
    textColor: 'text-[#B45309]',
  },
  upcoming: {
    label: 'Due ≤ 30d',
    dotColor: 'bg-[#1D4ED8]',
    textColor: 'text-[#1D4ED8]',
  },
  scheduled: {
    label: 'Scheduled',
    dotColor: 'bg-[#047857]',
    textColor: 'text-[#047857]',
  },
  inactive: {
    label: 'Inactive',
    dotColor: 'bg-[#A8A29E]',
    textColor: 'text-[#78716C]',
  },
};

export const STATUS_META: Record<
  SubscriptionStatus,
  { label: string; dotColor: string; textColor: string; badgeClass: string }
> = {
  active: {
    label: 'Active',
    dotColor: 'bg-[#047857]',
    textColor: 'text-[#141413]',
    badgeClass: 'bg-[#ECFDF5] text-[#065F46] ring-1 ring-inset ring-[#A7F3D0]',
  },
  trial: {
    label: 'Trial',
    dotColor: 'bg-[#0F766E]',
    textColor: 'text-[#0F766E]',
    badgeClass: 'bg-[#F0FDFA] text-[#115E59] ring-1 ring-inset ring-[#99F6E4]',
  },
  paused: {
    label: 'Paused',
    dotColor: 'bg-[#B45309]',
    textColor: 'text-[#92400E]',
    badgeClass: 'bg-[#FFFBEB] text-[#92400E] ring-1 ring-inset ring-[#FDE68A]',
  },
  cancelled: {
    label: 'Cancelled',
    dotColor: 'bg-[#A8A29E]',
    textColor: 'text-[#78716C]',
    badgeClass: 'bg-[#F5F5F4] text-[#57534E] ring-1 ring-inset ring-[#E7E5E4]',
  },
};

export const CATEGORY_BAR_COLORS: Record<SubscriptionCategory, string> = {
  Design: '#0F766E',
  Engineering: '#141413',
  Infrastructure: '#1D4ED8',
  Operations: '#57554E',
  Analytics: '#0E7490',
  Security: '#B45309',
  Productivity: '#44403C',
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
