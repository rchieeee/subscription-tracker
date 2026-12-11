'use client';

import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Database,
  Lock,
  Plus,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { buildCsvExport, formatCurrency, splitCurrencyParts } from '@/lib/domain';
import type {
  DashboardSummary,
  StorageEngine,
  SubscriptionWithMetrics,
  WorkspaceRole,
  WorkspaceSession,
} from '@/lib/types';
import { CategorySpendPanel } from './CategorySpendPanel';
import { ConfirmDialog } from './ConfirmDialog';
import { RenewalRadar } from './RenewalRadar';
import { SubscriptionModal } from './SubscriptionModal';
import { SubscriptionTable, type TableFilters } from './SubscriptionTable';
import { STORAGE_LABEL_MAP } from './ui-helpers';

const EMPTY_SUMMARY: DashboardSummary = {
  totalCount: 0,
  activeCount: 0,
  trialCount: 0,
  pausedCount: 0,
  cancelledCount: 0,
  totalSeats: 0,
  monthlySpendUsd: 0,
  annualSpendUsd: 0,
  overdueCount: 0,
  dueWithin7DaysCount: 0,
  dueWithin30DaysCount: 0,
  renewing30DaysSpendUsd: 0,
  categoryBreakdown: [],
};

const DEFAULT_FILTERS: TableFilters = {
  q: '',
  status: 'all',
  category: 'all',
  cycle: 'all',
  urgency: 'all',
  sort: 'renewal_asc',
};

interface SubscriptionsApiPayload {
  subscriptions: SubscriptionWithMetrics[];
  upcomingRenewals?: SubscriptionWithMetrics[];
  summary: DashboardSummary;
  meta: {
    storage: StorageEngine;
    totalCount: number;
    filteredCount: number;
    seeded: boolean;
  };
}

interface ToastMessage {
  id: number;
  kind: 'success' | 'error';
  text: string;
}

export function SubscriptionTrackerApp() {
  const [session, setSession] = useState<WorkspaceSession | null>(null);
  const [subscriptions, setSubscriptions] = useState<SubscriptionWithMetrics[]>([]);
  const [upcomingRenewals, setUpcomingRenewals] = useState<SubscriptionWithMetrics[]>([]);
  const [summary, setSummary] = useState<DashboardSummary>(EMPTY_SUMMARY);
  const [storageEngine, setStorageEngine] = useState<StorageEngine | null>(null);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [filters, setFilters] = useState<TableFilters>(DEFAULT_FILTERS);
  const [loading, setLoading] = useState<boolean>(true);
  const [switchingRole, setSwitchingRole] = useState<boolean>(false);
  const [renewingId, setRenewingId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingSub, setEditingSub] = useState<SubscriptionWithMetrics | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SubscriptionWithMetrics | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState<boolean>(false);
  const [confirmBusy, setConfirmBusy] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, kind, text });
    window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 4000);
  }, []);

  const fetchSession = useCallback(async () => {
    const res = await fetch('/api/session', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error('Failed to load workspace session');
    }
    const data = (await res.json()) as WorkspaceSession;
    setSession(data);
  }, []);

  const fetchSubscriptions = useCallback(
    async (activeFilters: TableFilters, signal?: AbortSignal) => {
      const params = new URLSearchParams();
      if (activeFilters.q.trim()) params.set('q', activeFilters.q.trim());
      if (activeFilters.status !== 'all') params.set('status', activeFilters.status);
      if (activeFilters.category !== 'all') params.set('category', activeFilters.category);
      if (activeFilters.cycle !== 'all') params.set('cycle', activeFilters.cycle);
      if (activeFilters.urgency !== 'all') params.set('urgency', activeFilters.urgency);
      params.set('sort', activeFilters.sort);

      const res = await fetch(`/api/subscriptions?${params.toString()}`, {
        cache: 'no-store',
        signal,
      });

      if (!res.ok) {
        throw new Error('Failed to load subscriptions');
      }

      const data = (await res.json()) as SubscriptionsApiPayload;
      setSubscriptions(data.subscriptions);
      setUpcomingRenewals(
        data.upcomingRenewals ??
          data.subscriptions
            .filter((item) => item.status === 'active' || item.status === 'trial')
            .slice(0, 4)
      );
      setSummary(data.summary);
      setStorageEngine(data.meta.storage);
      setTotalCount(data.meta.totalCount);
    },
    []
  );

  useEffect(() => {
    void fetchSession().catch(() => {
      showToast('error', 'Unable to initialize workspace session.');
    });
  }, [fetchSession, showToast]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetchSubscriptions(filters, controller.signal)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        showToast('error', 'Failed to refresh subscriptions from storage.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [filters, fetchSubscriptions, showToast]);

  async function handleRoleSwitch(targetRole: WorkspaceRole) {
    if (!session || session.role === targetRole || switchingRole) {
      return;
    }
    setSwitchingRole(true);
    try {
      const res = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: targetRole }),
      });
      if (!res.ok) {
        throw new Error('Role switch failed');
      }
      const nextSession = (await res.json()) as WorkspaceSession;
      setSession(nextSession);
      showToast(
        'success',
        nextSession.role === 'admin'
          ? `Switched to Admin (${nextSession.user.name}) — full write access enabled.`
          : `Switched to Viewer (${nextSession.user.name}) — read-only audit mode.`
      );
    } catch {
      showToast('error', 'Unable to switch workspace role.');
    } finally {
      setSwitchingRole(false);
    }
  }

  async function handleRenew(sub: SubscriptionWithMetrics) {
    if (!session?.permissions.canEdit) {
      showToast('error', 'Viewer role has read-only access.');
      return;
    }
    setRenewingId(sub.id);
    try {
      const res = await fetch(`/api/subscriptions/${sub.id}/renew`, {
        method: 'POST',
      });
      const payload = (await res.json()) as {
        subscription?: SubscriptionWithMetrics;
        error?: string;
      };
      if (!res.ok || !payload.subscription) {
        showToast('error', payload.error || 'Failed to renew subscription.');
        return;
      }
      await fetchSubscriptions(filters);
      showToast(
        'success',
        `Renewed ${payload.subscription.name} — next renewal set to ${payload.subscription.renewalDate}.`
      );
    } catch {
      showToast('error', 'Network error while advancing renewal date.');
    } finally {
      setRenewingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setConfirmBusy(true);
    try {
      const res = await fetch(`/api/subscriptions/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast('error', payload.error || 'Unable to delete subscription.');
        return;
      }
      const removedName = deleteTarget.name;
      setDeleteTarget(null);
      await fetchSubscriptions(filters);
      showToast('success', `Removed "${removedName}" from SubLedger.`);
    } catch {
      showToast('error', 'Network error while deleting subscription.');
    } finally {
      setConfirmBusy(false);
    }
  }

  async function handleResetMode(mode: 'seed' | 'clear') {
    setConfirmBusy(true);
    try {
      const res = await fetch('/api/subscriptions/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const payload = (await res.json()) as { error?: string; count?: number };
      if (!res.ok) {
        showToast('error', payload.error || 'Unable to update dataset.');
        return;
      }
      setClearConfirmOpen(false);
      await fetchSubscriptions(filters);
      showToast(
        'success',
        mode === 'clear'
          ? 'Cleared all subscriptions to verify empty state & reload persistence.'
          : `Restored ${payload.count ?? 9} synthetic sample subscriptions.`
      );
    } catch {
      showToast('error', 'Network error while resetting demo dataset.');
    } finally {
      setConfirmBusy(false);
    }
  }

  function handleExportCsv() {
    const csv = buildCsvExport(subscriptions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'veltro-labs-subscriptions.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('success', `Exported ${subscriptions.length} subscription records to CSV.`);
  }

  const canCreate = Boolean(session?.permissions.canCreate);
  const canEdit = Boolean(session?.permissions.canEdit);
  const canReset = Boolean(session?.permissions.canReset);
  const urgentCount = summary.overdueCount + summary.dueWithin7DaysCount;
  const urgentFilterActive = filters.urgency === 'urgent';

  const monthlyParts = splitCurrencyParts(summary.monthlySpendUsd, 'USD');
  const thirtyDayParts = splitCurrencyParts(summary.renewing30DaysSpendUsd, 'USD');

  return (
    <div className="min-h-dvh bg-[#F7F6F3] text-[#141413]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[#141413] focus:px-3.5 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      {/* Slim Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-[#E6E4DD] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            {/* Geometric Ledger Mark */}
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="24" height="24" rx="5" fill="#141413" />
              <rect x="6" y="6.5" width="12" height="2.2" rx="1" fill="#FFFFFF" />
              <rect x="6" y="11" width="8" height="2.2" rx="1" fill="#FFFFFF" />
              <rect x="6" y="15.5" width="10" height="2.2" rx="1" fill="#14B8A6" />
            </svg>

            <div className="flex flex-wrap items-center gap-1.5 text-sm">
              <h1 className="font-semibold tracking-tight text-[#141413]">
                SubLedger
              </h1>
              <span className="text-[#D5D2C9]">/</span>
              <span className="font-medium text-[#57554E]">Veltro Labs</span>
              <span className="ml-1 hidden rounded border border-[#E6E4DD] bg-[#FAF9F6] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#65625B] sm:inline-block">
                Simulated
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Segmented Role Control */}
            <div
              role="group"
              aria-label="Workspace role switcher"
              className="inline-flex items-center rounded-md border border-[#E6E4DD] bg-[#F2F1EC] p-0.5"
            >
              <button
                type="button"
                disabled={switchingRole}
                onClick={() => void handleRoleSwitch('admin')}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  session?.role === 'admin'
                    ? 'bg-white text-[#141413] shadow-sm'
                    : 'text-[#57554E] hover:text-[#141413]'
                }`}
              >
                Admin · Nadia
              </button>
              <button
                type="button"
                disabled={switchingRole}
                onClick={() => void handleRoleSwitch('viewer')}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  session?.role === 'viewer'
                    ? 'bg-white text-[#141413] shadow-sm'
                    : 'text-[#57554E] hover:text-[#141413]'
                }`}
              >
                Viewer · Rohan
              </button>
            </div>

            <button
              type="button"
              disabled={!canCreate}
              onClick={() => {
                setEditingSub(null);
                setModalOpen(true);
              }}
              title={
                canCreate
                  ? 'Record a new software subscription'
                  : 'Viewer role is read-only — switch to Admin to add records'
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#141413] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#292825] disabled:cursor-not-allowed disabled:bg-[#D5D2C9] disabled:text-[#57554E]"
            >
              {canCreate ? <Plus className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              Record Subscription
            </button>
          </div>
        </div>
      </header>

      {/* Full-Width Hairline Viewer Strip */}
      {session?.role === 'viewer' && (
        <div
          role="status"
          className="border-b border-[#E6D9A2] bg-[#FEFCE8]"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-[#713F12] sm:px-6 lg:px-8">
            <div className="flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
              <span>
                <strong>Viewer Mode Active ({session.user.name}):</strong> Read-only audit view.
                Write mutations are locked in UI and rejected server-side with{' '}
                <code className="font-mono font-semibold">403 Forbidden</code>.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleRoleSwitch('admin')}
              className="rounded border border-[#CA8A04] bg-white px-2.5 py-1 text-xs font-medium text-[#713F12] transition-colors hover:bg-[#FEF9C3]"
            >
              Switch to Admin
            </button>
          </div>
        </div>
      )}

      <main
        id="main-content"
        className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8"
      >
        {/* Unified 4-Column Architectural KPI Strip */}
        <section
          aria-label="Subscription spend and renewal summary"
          className="grid grid-cols-1 overflow-hidden rounded-lg border border-[#E6E4DD] bg-white sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="border-b border-[#E6E4DD] p-5 sm:border-r lg:border-b-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57554E]">
              Monthly Recurring Spend
            </p>
            <p className="tabular-nums mt-2 text-[28px] font-semibold leading-none tracking-tight text-[#141413]">
              {monthlyParts.whole}
              <span className="text-xl font-medium text-[#65625B]">
                {monthlyParts.fraction}
              </span>
            </p>
            <p className="tabular-nums mt-2 text-xs text-[#65625B]">
              {formatCurrency(summary.annualSpendUsd, 'USD')} annualized run rate
            </p>
          </div>

          <div className="border-b border-[#E6E4DD] p-5 lg:border-b-0 lg:border-r">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57554E]">
              Active Portfolio
            </p>
            <p className="tabular-nums mt-2 text-[28px] font-semibold leading-none tracking-tight text-[#141413]">
              {summary.activeCount + summary.trialCount}
            </p>
            <p className="tabular-nums mt-2 text-xs text-[#65625B]">
              {summary.totalSeats} licensed seats · {summary.trialCount} trial ·{' '}
              {summary.cancelledCount} cancelled
            </p>
          </div>

          <div className="border-b border-[#E6E4DD] p-5 sm:border-b-0 sm:border-r">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57554E]">
              30-Day Renewal Exposure
            </p>
            <p className="tabular-nums mt-2 text-[28px] font-semibold leading-none tracking-tight text-[#141413]">
              {thirtyDayParts.whole}
              <span className="text-xl font-medium text-[#65625B]">
                {thirtyDayParts.fraction}
              </span>
            </p>
            <p className="tabular-nums mt-2 text-xs text-[#65625B]">
              {summary.dueWithin30DaysCount}{' '}
              {summary.dueWithin30DaysCount === 1 ? 'contract' : 'contracts'} due within 30 days
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                urgency: prev.urgency === 'urgent' ? 'all' : 'urgent',
              }))
            }
            disabled={totalCount === 0}
            aria-pressed={urgentFilterActive}
            className={`group flex flex-col justify-between p-5 text-left transition-colors duration-150 ${
              urgentFilterActive
                ? 'bg-[#FFF1F2]/75'
                : totalCount > 0
                  ? 'hover:bg-[#FAF9F6]'
                  : ''
            }`}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57554E]">
                {urgentCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-[#BE123C]"
                  />
                )}
                Attention Required (≤ 7d)
              </span>
              {totalCount > 0 && (
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-3.5 text-[#65625B] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#141413]"
                />
              )}
            </div>
            <p
              className={`tabular-nums mt-2 text-[28px] font-semibold leading-none tracking-tight ${
                urgentCount > 0 ? 'text-[#BE123C]' : 'text-[#141413]'
              }`}
            >
              {urgentCount}
            </p>
            <p className="tabular-nums mt-2 text-xs text-[#65625B]">
              {summary.overdueCount} overdue · {summary.dueWithin7DaysCount} due ≤ 7d
              {urgentFilterActive ? ' · Filtered' : ''}
            </p>
          </button>
        </section>

        {/* Analytical & Action Band (Only when records exist) */}
        {totalCount > 0 && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <RenewalRadar
                items={upcomingRenewals}
                canEdit={canEdit}
                renewingId={renewingId}
                onRenew={(sub) => void handleRenew(sub)}
              />
            </div>
            <div className="lg:col-span-5">
              <CategorySpendPanel
                items={summary.categoryBreakdown}
                activeCategory={filters.category}
                onSelectCategory={(category) =>
                  setFilters((prev) => ({ ...prev, category }))
                }
              />
            </div>
          </div>
        )}

        {/* Precision Ledger Table */}
        <SubscriptionTable
          subscriptions={subscriptions}
          summary={summary}
          totalCount={totalCount}
          loading={loading}
          filters={filters}
          canEdit={canEdit}
          canReset={canReset}
          renewingId={renewingId}
          onFiltersChange={setFilters}
          onResetFilters={() => setFilters(DEFAULT_FILTERS)}
          onCreateClick={() => {
            setEditingSub(null);
            setModalOpen(true);
          }}
          onEditClick={(sub) => {
            setEditingSub(sub);
            setModalOpen(true);
          }}
          onDeleteClick={(sub) => setDeleteTarget(sub)}
          onRenewClick={(sub) => void handleRenew(sub)}
          onExportCsv={handleExportCsv}
          onLoadSampleData={() => void handleResetMode('seed')}
          onClearAllRequest={() => setClearConfirmOpen(true)}
        />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="mx-auto mt-2 flex max-w-7xl flex-wrap items-center justify-between gap-2 border-t border-[#E6E4DD] px-4 py-5 text-xs text-[#65625B] sm:px-6 lg:px-8">
        <span>
          Assessment FS-023 · Veltro Labs Standalone Prototype · Synthetic Records Only (Zero PII)
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#57554E]">
          <Database aria-hidden="true" className="size-3.5 text-[#0F766E]" />
          Storage: {storageEngine ? STORAGE_LABEL_MAP[storageEngine] : 'Connecting...'}
        </span>
      </footer>

      {/* Slide-Over Create / Edit Drawer */}
      <SubscriptionModal
        open={modalOpen}
        editing={editingSub}
        onClose={() => {
          setModalOpen(false);
          setEditingSub(null);
        }}
        onSaved={(saved, mode) => {
          setModalOpen(false);
          setEditingSub(null);
          void fetchSubscriptions(filters);
          showToast(
            'success',
            mode === 'create'
              ? `Recorded "${saved.name}" (renews ${saved.renewalDate}).`
              : `Updated "${saved.name}" successfully.`
          );
        }}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete subscription record?"
        description={
          deleteTarget
            ? `This will permanently remove "${deleteTarget.name}" (${deleteTarget.vendor}) from persistent storage.`
            : ''
        }
        confirmLabel="Delete Record"
        variant="danger"
        busy={confirmBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Clear All Empty-State Verification Confirmation */}
      <ConfirmDialog
        open={clearConfirmOpen}
        title="Clear all subscriptions to test empty state?"
        description="This removes every record from storage while preserving initialization metadata, confirming that the empty state persists across full browser reloads. You can restore the 9 sample records anytime."
        confirmLabel="Clear All Records"
        variant="warning"
        busy={confirmBusy}
        onConfirm={() => void handleResetMode('clear')}
        onCancel={() => setClearConfirmOpen(false)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`animate-toast-in fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-50 flex max-w-md items-center gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.kind === 'success'
              ? 'border-[#E6E4DD] bg-white text-[#141413]'
              : 'border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-[#0F766E]" />
          ) : (
            <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-[#BE123C]" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
