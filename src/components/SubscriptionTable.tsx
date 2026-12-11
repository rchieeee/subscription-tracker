'use client';

import {
  Database,
  Download,
  FilterX,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Trash2,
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
  SUBSCRIPTION_STATUSES,
  type SubscriptionWithMetrics,
} from '@/lib/types';
import {
  CYCLE_LABEL_MAP,
  CYCLE_SHORT_MAP,
  STATUS_BADGE_MAP,
  URGENCY_BADGE_MAP,
} from './ui-helpers';

export interface TableFilters {
  q: string;
  status: string;
  category: string;
  cycle: string;
  sort: string;
}

interface SubscriptionTableProps {
  subscriptions: SubscriptionWithMetrics[];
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

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const hasActiveFilters =
    filters.q.trim() !== '' ||
    filters.status !== 'all' ||
    filters.category !== 'all' ||
    filters.cycle !== 'all';

  return (
    <section
      aria-label="Software subscriptions directory"
      className="rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              aria-label="Search subscriptions"
              value={filters.q}
              onChange={(e) => onFiltersChange({ ...filters, q: e.target.value })}
              placeholder="Search software, vendor, owner..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => onFiltersChange({ ...filters, status: e.target.value })}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          >
            <option value="all">All Statuses</option>
            {SUBSCRIPTION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {STATUS_BADGE_MAP[st].label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => onFiltersChange({ ...filters, category: e.target.value })}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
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
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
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
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          >
            <option value="renewal_asc">Renewal Date (Soonest)</option>
            <option value="renewal_desc">Renewal Date (Latest)</option>
            <option value="cost_desc">Monthly Spend (High → Low)</option>
            <option value="cost_asc">Monthly Spend (Low → High)</option>
            <option value="name_asc">Software Name (A → Z)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-slate-500">
            Showing <span className="tabular-nums font-semibold text-slate-700">{subscriptions.length}</span> of{' '}
            <span className="tabular-nums font-semibold text-slate-700">{totalCount}</span>
          </span>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={subscriptions.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>

          {canReset && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
                Demo Data
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-20 mt-1.5 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onLoadSampleData();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-indigo-600" />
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
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-45"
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

      {/* Loading skeleton */}
      {loading && subscriptions.length === 0 ? (
        <div className="space-y-3 p-6">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-14 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : totalCount === 0 ? (
        /* True Empty State */
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <Database className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            No software subscriptions recorded yet
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-slate-500">
            Your persisted ledger is currently empty. Reloading the page preserves this empty
            state until you record a new subscription or restore the synthetic sample dataset.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={!canEdit}
              onClick={onCreateClick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {canEdit ? <Plus className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              Record First Subscription
            </button>
            {canReset && (
              <button
                type="button"
                onClick={onLoadSampleData}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4 text-indigo-600" />
                Load Sample Data
              </button>
            )}
          </div>
        </div>
      ) : subscriptions.length === 0 ? (
        /* Filtered Empty State */
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <FilterX className="h-5 w-5" />
          </div>
          <h3 className="mt-3.5 text-base font-semibold text-slate-900">
            No subscriptions match your current filters
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Adjust your search term, status, category, or billing cycle filter to inspect matching
            records.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Clear All Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Software & Vendor</th>
                  <th className="px-4 py-3">Renewal Schedule</th>
                  <th className="px-4 py-3 text-right">Billing & Monthly Eq.</th>
                  <th className="px-4 py-3">Seats & Owner</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {subscriptions.map((sub) => {
                  const urgencyMeta = URGENCY_BADGE_MAP[sub.urgency];
                  const statusMeta = STATUS_BADGE_MAP[sub.status];
                  const isRenewing = renewingId === sub.id;

                  return (
                    <tr
                      key={sub.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-start gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-700">
                            {sub.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900">{sub.name}</span>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                {sub.category}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500">{sub.vendor}</p>
                            {sub.notes && (
                              <p className="mt-1 max-w-xs truncate text-xs text-slate-400">
                                {sub.notes}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-col gap-1">
                          <span className="tabular-nums font-medium text-slate-900">
                            {formatDisplayDate(sub.renewalDate)}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${urgencyMeta.className}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${urgencyMeta.dotClassName}`}
                              />
                              {formatCountdownLabel(sub.daysUntilRenewal, sub.status)}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              <RefreshCw className="h-3 w-3 text-slate-400" />
                              {sub.autoRenew ? 'Auto' : 'Manual'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="tabular-nums font-semibold text-slate-900">
                          {formatCurrency(sub.cost, sub.currency)}
                          <span className="text-xs font-normal text-slate-500">
                            {CYCLE_SHORT_MAP[sub.billingCycle]}
                          </span>
                        </div>
                        <div className="tabular-nums mt-0.5 text-xs text-slate-500">
                          {formatCurrency(sub.monthlyCostUsd, 'USD')}/mo eq.
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="text-sm font-medium text-slate-800">{sub.ownerName}</div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          <span className="tabular-nums font-medium text-slate-700">
                            {sub.seats}
                          </span>{' '}
                          {sub.seats === 1 ? 'seat' : 'seats'} · {sub.department}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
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
                            className="rounded-lg p-1.5 text-indigo-600 transition-colors hover:bg-indigo-50 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
                          >
                            <RotateCw className={`h-4 w-4 ${isRenewing ? 'animate-spin' : ''}`} />
                          </button>
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => onEditClick(sub)}
                            title={canEdit ? `Edit ${sub.name}` : 'Viewer role is read-only'}
                            aria-label={`Edit ${sub.name}`}
                            className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => onDeleteClick(sub)}
                            title={canEdit ? `Delete ${sub.name}` : 'Viewer role is read-only'}
                            aria-label={`Delete ${sub.name}`}
                            className="rounded-lg p-1.5 text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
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

          {/* Mobile / Tablet Card View */}
          <div className="divide-y divide-slate-200 lg:hidden">
            {subscriptions.map((sub) => {
              const urgencyMeta = URGENCY_BADGE_MAP[sub.urgency];
              const statusMeta = STATUS_BADGE_MAP[sub.status];
              const isRenewing = renewingId === sub.id;

              return (
                <div key={sub.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{sub.name}</span>
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {sub.vendor} · {sub.category}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="tabular-nums text-sm font-semibold text-slate-900">
                        {formatCurrency(sub.cost, sub.currency)}
                        <span className="text-xs font-normal text-slate-500">
                          {CYCLE_SHORT_MAP[sub.billingCycle]}
                        </span>
                      </div>
                      <div className="tabular-nums text-[11px] text-slate-500">
                        {formatCurrency(sub.monthlyCostUsd, 'USD')}/mo eq.
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-nums font-medium text-slate-800">
                        {formatDisplayDate(sub.renewalDate)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${urgencyMeta.className}`}
                      >
                        {formatCountdownLabel(sub.daysUntilRenewal, sub.status)}
                      </span>
                    </div>
                    <span>
                      {sub.seats} seats · {sub.ownerName}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!canEdit || isRenewing}
                      onClick={() => onRenewClick(sub)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:text-slate-300"
                    >
                      <RotateCw className={`h-3.5 w-3.5 ${isRenewing ? 'animate-spin' : ''}`} />
                      Renew
                    </button>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => onEditClick(sub)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => onDeleteClick(sub)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:text-slate-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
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
