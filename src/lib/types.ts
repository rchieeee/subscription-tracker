export const SUBSCRIPTION_CATEGORIES = [
  'Engineering',
  'Design',
  'Infrastructure',
  'Productivity',
  'Security',
  'Analytics',
  'Operations',
] as const;

export type SubscriptionCategory = (typeof SUBSCRIPTION_CATEGORIES)[number];

export const BILLING_CYCLES = ['monthly', 'quarterly', 'annual'] as const;

export type BillingCycle = (typeof BILLING_CYCLES)[number];

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR'] as const;

export type Currency = (typeof CURRENCIES)[number];

export const SUBSCRIPTION_STATUSES = ['active', 'trial', 'paused', 'cancelled'] as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const WORKSPACE_ROLES = ['admin', 'viewer'] as const;

export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export type RenewalUrgency =
  | 'overdue'
  | 'due_today'
  | 'due_soon'
  | 'upcoming'
  | 'scheduled'
  | 'inactive';

export interface Subscription {
  id: number;
  name: string;
  vendor: string;
  category: SubscriptionCategory;
  billingCycle: BillingCycle;
  cost: number;
  currency: Currency;
  seats: number;
  renewalDate: string;
  status: SubscriptionStatus;
  autoRenew: boolean;
  department: string;
  ownerName: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionCreateInput {
  name: string;
  vendor: string;
  category: SubscriptionCategory;
  billingCycle: BillingCycle;
  cost: number;
  currency: Currency;
  seats: number;
  renewalDate: string;
  status: SubscriptionStatus;
  autoRenew: boolean;
  department: string;
  ownerName: string;
  notes: string;
}

export type SubscriptionUpdateInput = Partial<SubscriptionCreateInput>;

export interface SubscriptionWithMetrics extends Subscription {
  monthlyCost: number;
  annualCost: number;
  monthlyCostUsd: number;
  annualCostUsd: number;
  daysUntilRenewal: number;
  urgency: RenewalUrgency;
}

export interface CategorySpendItem {
  category: SubscriptionCategory;
  monthlySpendUsd: number;
  count: number;
  sharePercent: number;
}

export interface DashboardSummary {
  totalCount: number;
  activeCount: number;
  trialCount: number;
  pausedCount: number;
  cancelledCount: number;
  totalSeats: number;
  monthlySpendUsd: number;
  annualSpendUsd: number;
  overdueCount: number;
  dueWithin7DaysCount: number;
  dueWithin30DaysCount: number;
  renewing30DaysSpendUsd: number;
  categoryBreakdown: CategorySpendItem[];
}

export type StorageEngine = 'supabase' | 'sqlite' | 'json';

export interface WorkspaceUser {
  name: string;
  email: string;
  title: string;
}

export interface WorkspacePermissions {
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canReset: boolean;
}

export interface WorkspaceSession {
  role: WorkspaceRole;
  user: WorkspaceUser;
  permissions: WorkspacePermissions;
}
