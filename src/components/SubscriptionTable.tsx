'use client';

import {
  Download,
  FilterX,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  formatCountdownLabel,
  formatCurrency,
  formatDisplayDate,
} from '@/lib/domain';
import {
  BILLING_CYCLES,
  SUBSCRIPTION_CATEGORIES,
  type DashboardSummary,
  type SubscriptionWithMetrics,
} from '@/lib/types';
import {
  CYCLE_LABEL_MAP,
  CYCLE_SHORT_MAP,
  STATUS_META,
  URGENCY_META,
} from './ui-helpers';

export interface TableFilters {
  q: string;
  status: string;
  category: string;
  cycle: string;
  urgency: string;
  sort: string;
}

interface SubscriptionTableProps {
  subscriptions: SubscriptionWithMetrics[];
  summary: DashboardSummary;
  totalCount: number;
  loading: boolean;
  filters: TableFilters;
  canEdit: boolean;
  canReset: boolean;
  renewingId: number | null;
  onFiltersChange: (next: TableFilters) => void;
  onResetFilters: () => void;
  onCreateClick: () => void;
  onEditClick: (sub: SubscriptionWithMetrics) => void;
  onDeleteClick: (sub: SubscriptionWithMetrics) => void;
  onRenewClick: (sub: SubscriptionWithMetrics) => void;
  onExportCsv: () => void;
  onLoadSampleData: () => void;
  onClearAllRequest: () => void;
}

export function SubscriptionTable({
  subscriptions,
  summary,
  totalCount,
  loading,
  filters,
  canEdit,
  canReset,
  renewingId,
  onFiltersChange,
  onResetFilters,
  onCreateClick,
  onEditClick,
  onDeleteClick,
  onRenewClick,
  onExportCsv,
  onLoadSampleData,
  onClearAllRequest,
}: SubscriptionTableProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuTriggerRef.current?.focus();
      }
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const statusTabs = [
    { id: 'all', label: 'All', count: summary.totalCount },
    { id: 'active', label: 'Active', count: summary.activeCount },
    { id: 'trial', label: 'Trial', count: summary.trialCount },
    { id: 'paused', label: 'Paused', count: summary.pausedCount },
    { id: 'cancelled', label: 'Cancelled', count: summary.cancelledCount },
  ];

  const hasActiveFilters =
    filters.q.trim() !== '' ||
    filters.status !== 'all' ||
    filters.category !== 'all' ||
    filters.cycle !== 'all' ||
    filters.urgency !== 'all';

  return (
    <section
      aria-label="Software subscriptions ledger"
      className="rounded-lg border border-[#E6E4DD] bg-white"
    >
      {/* Integrated Status Tab Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E4DD] px-4 sm:px-5">
        <div
          role="tablist"
          aria-label="Filter by subscription status"
          className="flex flex-wrap items-center gap-0.5 sm:flex-nowrap sm:gap-1"
        >
          {statusTabs.map((tab) => {
            const active = filters.status === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onFiltersChange({ ...filters, status: tab.id })}
                className={`relative inline-flex shrink-0 items-center gap-1.5 px-2.5 py-2.5 text-xs font-medium transition-colors duration-150 sm:px-3 sm:py-3 ${
                  active
                    ? 'text-[#141413]'
                    : 'text-[#65625B] hover:text-[#141413]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`tabular-nums rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    active
                      ? 'bg-[#141413] text-white'
                      : 'bg-[#F2F1EC] text-[#57554E]'
                  }`}
                >
                  {tab.count}
                </span>
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#141413]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Active Contextual Filter Chips */}
        {(filters.category !== 'all' || filters.urgency !== 'all') && (
          <div className="flex flex-wrap items-center gap-1.5 py-2">
            {filters.category !== 'all' && (
              <button
                type="button"
                onClick={() => onFiltersChange({ ...filters, category: 'all' })}
                className="inline-flex items-center gap-1 rounded border border-[#D5D2C9] bg-[#FAF9F6] px-2 py-1 text-[11px] font-medium text-[#141413] hover:bg-[#F2F1EC]"
              >
                Category: {filters.category}
                <X className="size-3 text-[#65625B]" />
              </button>
            )}
            {filters.urgency !== 'all' && (
              <button
                type="button"
                onClick={() => onFiltersChange({ ...filters, urgency: 'all' })}
                className="inline-flex items-center gap-1 rounded border border-[#FECDD3] bg-[#FFF1F2] px-2 py-1 text-[11px] font-medium text-[#BE123C] hover:bg-[#FFE4E6]"
              >
                Urgent Renewals Only
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Control Toolbar */}
      <div className="flex flex-col gap-3 border-b border-[#E6E4DD] bg-[#FAF9F6]/60 px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-2.5 size-3.5 text-[#65625B]" />
            <input
              type="search"
              aria-label="Search subscriptions"
              value={filters.q}
              onChange={(e) => onFiltersChange({ ...filters, q: e.target.value })}
              placeholder="Search software, vendor, owner..."
              className="h-8 w-full rounded-md border border-[#D5D2C9] bg-white pl-8 pr-3 text-xs text-[#141413] placeholder-[#6F6C65] outline-none transition-colors duration-150 focus:border-[#141413]"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => onFiltersChange({ ...filters, category: e.target.value })}
            className="h-8 rounded-md border border-[#D5D2C9] bg-white px-2.5 text-xs text-[#141413] outline-none focus:border-[#141413]"
          >
            <option value="all">All Categories</option>
            {SUBSCRIPTION_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by billing cycle"
            value={filters.cycle}
            onChange={(e) => onFiltersChange({ ...filters, cycle: e.target.value })}
            className="h-8 rounded-md border border-[#D5D2C9] bg-white px-2.5 text-xs text-[#141413] outline-none focus:border-[#141413]"
          >
            <option value="all">All Cycles</option>
            {BILLING_CYCLES.map((cy) => (
              <option key={cy} value={cy}>
                {CYCLE_LABEL_MAP[cy]}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort subscriptions"
            value={filters.sort}
            onChange={(e) => onFiltersChange({ ...filters, sort: e.target.value })}
            className="h-8 rounded-md border border-[#D5D2C9] bg-white px-2.5 text-xs text-[#141413] outline-none focus:border-[#141413]"
          >
            <option value="renewal_asc">Renewal Date (Soonest)</option>
            <option value="renewal_desc">Renewal Date (Latest)</option>
            <option value="cost_desc">Monthly Spend (High → Low)</option>
            <option value="cost_asc">Monthly Spend (Low → High)</option>
            <option value="name_asc">Software Name (A → Z)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
          <span className="text-xs text-[#65625B]">
            Showing{' '}
            <span className="tabular-nums font-semibold text-[#141413]">
              {subscriptions.length}
            </span>{' '}
            of{' '}
            <span className="tabular-nums font-semibold text-[#141413]">
              {totalCount}
            </span>
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportCsv}
              disabled={subscriptions.length === 0}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#D5D2C9] bg-white px-2.5 text-xs font-medium text-[#141413] transition-colors hover:bg-[#F2F1EC] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5 text-[#57554E]" />
              Export CSV
            </button>

            {canReset && (
              <div className="relative" ref={menuRef}>
                <button
                  ref={menuTriggerRef}
                  type="button"
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#D5D2C9] bg-white px-2.5 text-xs font-medium text-[#141413] transition-colors duration-150 hover:bg-[#F2F1EC]"
                >
                  <MoreHorizontal aria-hidden="true" className="size-3.5 text-[#57554E]" />
                  Dataset
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="animate-dialog-in absolute right-0 z-20 mt-1.5 w-56 rounded-lg border border-[#E6E4DD] bg-white p-1 shadow-lg"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onLoadSampleData();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-[#141413] hover:bg-[#F2F1EC]"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-[#0F766E]" />
                      Restore 9 Sample Records
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={totalCount === 0}
                      onClick={() => {
                        setMenuOpen(false);
                        onClearAllRequest();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-[#BE123C] hover:bg-[#FFF1F2] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear All (Test Empty State)
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && subscriptions.length === 0 ? (
        <div className="space-y-3 p-5">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-12 animate-pulse rounded bg-[#F2F1EC]" />
          ))}
        </div>
      ) : totalCount === 0 ? (
        /* Editorial True Empty State */
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <svg
            width="44"
            height="44"
            viewBox="0 0 44 44"
            fill="none"
            aria-hidden="true"
            className="text-[#65625B]"
          >
            <rect
              x="4"
              y="7"
              width="36"
              height="30"
              rx="4"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path d="M4 15H40" stroke="currentColor" strokeWidth="1.5" />
            <path d="M11 22H23" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M11 28H19" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="31" cy="25" r="3.5" stroke="#0F766E" strokeWidth="1.5" />
          </svg>
          <h3 className="text-balance mt-4 text-base font-semibold text-[#141413]">
            No software subscriptions recorded
          </h3>
          <p className="text-pretty mt-1.5 max-w-md text-sm leading-relaxed text-[#57554E]">
            Your persisted ledger is empty. Reloading the browser preserves this empty state until
            you add a subscription or restore the synthetic sample dataset.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={!canEdit}
              onClick={onCreateClick}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#141413] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#292825] disabled:cursor-not-allowed disabled:bg-[#D5D2C9] disabled:text-[#57554E]"
            >
              {canEdit ? <Plus className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              Record First Subscription
            </button>
            {canReset && (
              <button
                type="button"
                onClick={onLoadSampleData}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D5D2C9] bg-white px-4 py-2 text-sm font-medium text-[#141413] transition-colors hover:bg-[#F2F1EC]"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#0F766E]" />
                Load Sample Data
              </button>
            )}
          </div>
        </div>
      ) : subscriptions.length === 0 ? (
        /* Filtered Empty State */
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-[#E6E4DD] bg-[#FAF9F6] text-[#57554E]">
            <FilterX className="h-5 w-5" />
          </div>
          <h3 className="text-balance mt-3.5 text-sm font-semibold text-[#141413]">
            No subscriptions match these filters
          </h3>
          <p className="text-pretty mt-1 max-w-sm text-xs leading-relaxed text-[#57554E]">
            Try clearing your search query, status tab, or category filter to view all records.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 rounded-md border border-[#D5D2C9] bg-white px-3.5 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#F2F1EC]"
            >
              Reset All Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Ledger Table */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E6E4DD] bg-[#FAF9F6] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57554E]">
                  <th className="px-5 py-2.5">Software</th>
                  <th className="px-4 py-2.5">Renewal</th>
                  <th className="px-4 py-2.5 text-right">Billing</th>
                  <th className="px-4 py-2.5">Ownership</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E4DD]">
                {subscriptions.map((sub) => {
                  const urgencyMeta = URGENCY_META[sub.urgency];
                  const statusMeta = STATUS_META[sub.status];
                  const isRenewing = renewingId === sub.id;

                  return (
                    <tr
                      key={sub.id}
                      className="group transition-colors hover:bg-[#FAF9F6]"
                    >
                      <td className="px-5 py-3.5 align-top">
                        <div className="flex items-start gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#E6E4DD] bg-[#FAF9F6] text-[11px] font-semibold text-[#57554E]">
                            {sub.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-[#141413]">
                                {sub.name}
                              </span>
                              <span className="rounded border border-[#E6E4DD] bg-white px-1.5 py-0.5 text-[10.5px] font-medium text-[#57554E]">
                                {sub.category}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#57554E]">
                              {sub.vendor}
                            </p>
                            {sub.notes && (
                              <p className="mt-1 max-w-xs truncate text-[11.5px] text-[#65625B]">
                                {sub.notes}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="tabular-nums text-[13px] font-medium text-[#141413]">
                          {formatDisplayDate(sub.renewalDate)}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-xs">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${urgencyMeta.dotColor}`}
                          />
                          <span className={`font-medium ${urgencyMeta.textColor}`}>
                            {formatCountdownLabel(sub.daysUntilRenewal, sub.status)}
                          </span>
                          <span className="text-[#D5D2C9]">·</span>
                          <span className="text-[#65625B]">
                            {sub.autoRenew ? 'Auto' : 'Manual'}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="tabular-nums text-[13.5px] font-semibold text-[#141413]">
                          {formatCurrency(sub.cost, sub.currency)}
                          <span className="text-xs font-normal text-[#65625B]">
                            {CYCLE_SHORT_MAP[sub.billingCycle]}
                          </span>
                        </div>
                        <div className="tabular-nums mt-0.5 text-xs text-[#65625B]">
                          {formatCurrency(sub.monthlyCostUsd, 'USD')}/mo eq.
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="text-[13px] font-medium text-[#141413]">
                          {sub.ownerName}
                        </div>
                        <div className="mt-0.5 text-xs text-[#65625B]">
                          <span className="tabular-nums font-medium text-[#57554E]">
                            {sub.seats}
                          </span>{' '}
                          {sub.seats === 1 ? 'seat' : 'seats'} · {sub.department}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotColor}`} />
                          {statusMeta.label}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 text-right align-top">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            disabled={!canEdit || isRenewing}
                            onClick={() => onRenewClick(sub)}
                            title={
                              canEdit
                                ? `Mark renewed (+1 ${sub.billingCycle} cycle)`
                                : 'Viewer role is read-only'
                            }
                            aria-label={`Renew ${sub.name}`}
                            className="rounded-md p-1.5 text-[#0F766E] transition-colors hover:bg-[#F0FDFA] disabled:cursor-not-allowed disabled:text-[#D5D2C9] disabled:hover:bg-transparent"
                          >
                            <RotateCw
                              className={`h-4 w-4 ${isRenewing ? 'animate-spin' : ''}`}
                            />
                          </button>
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => onEditClick(sub)}
                            title={canEdit ? `Edit ${sub.name}` : 'Viewer role is read-only'}
                            aria-label={`Edit ${sub.name}`}
                            className="rounded-md p-1.5 text-[#57554E] transition-colors hover:bg-[#F2F1EC] hover:text-[#141413] disabled:cursor-not-allowed disabled:text-[#D5D2C9] disabled:hover:bg-transparent"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => onDeleteClick(sub)}
                            title={canEdit ? `Delete ${sub.name}` : 'Viewer role is read-only'}
                            aria-label={`Delete ${sub.name}`}
                            className="rounded-md p-1.5 text-[#BE123C] transition-colors hover:bg-[#FFF1F2] disabled:cursor-not-allowed disabled:text-[#D5D2C9] disabled:hover:bg-transparent"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile / Tablet Ledger List */}
          <div className="divide-y divide-[#E6E4DD] lg:hidden">
            {subscriptions.map((sub) => {
              const urgencyMeta = URGENCY_META[sub.urgency];
              const statusMeta = STATUS_META[sub.status];
              const isRenewing = renewingId === sub.id;

              return (
                <div key={sub.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#141413]">{sub.name}</span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${statusMeta.badgeClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotColor}`} />
                          {statusMeta.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#57554E]">
                        {sub.vendor} · {sub.category}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="tabular-nums text-sm font-semibold text-[#141413]">
                        {formatCurrency(sub.cost, sub.currency)}
                        <span className="text-xs font-normal text-[#65625B]">
                          {CYCLE_SHORT_MAP[sub.billingCycle]}
                        </span>
                      </div>
                      <div className="tabular-nums text-[11px] text-[#65625B]">
                        {formatCurrency(sub.monthlyCostUsd, 'USD')}/mo eq.
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums font-medium text-[#141413]">
                        {formatDisplayDate(sub.renewalDate)}
                      </span>
                      <span className={`font-medium ${urgencyMeta.textColor}`}>
                        {formatCountdownLabel(sub.daysUntilRenewal, sub.status)}
                      </span>
                    </div>
                    <span className="text-[#57554E]">
                      {sub.seats} seats · {sub.ownerName}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!canEdit || isRenewing}
                      onClick={() => onRenewClick(sub)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#D5D2C9] bg-white px-2.5 py-1 text-xs font-medium text-[#0F766E] hover:bg-[#F0FDFA] disabled:cursor-not-allowed disabled:border-[#E6E4DD] disabled:text-[#A8A29E]"
                    >
                      <RotateCw className={`h-3 w-3 ${isRenewing ? 'animate-spin' : ''}`} />
                      Renew
                    </button>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => onEditClick(sub)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#D5D2C9] bg-white px-2.5 py-1 text-xs font-medium text-[#141413] hover:bg-[#F2F1EC] disabled:cursor-not-allowed disabled:border-[#E6E4DD] disabled:text-[#A8A29E]"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => onDeleteClick(sub)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#D5D2C9] bg-white px-2.5 py-1 text-xs font-medium text-[#BE123C] hover:bg-[#FFF1F2] disabled:cursor-not-allowed disabled:border-[#E6E4DD] disabled:text-[#A8A29E]"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
