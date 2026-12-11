'use client';

import {
  AlertCircle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Database,
  DollarSign,
  Layers,
  Lock,
  Plus,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { buildCsvExport, formatCurrency } from '@/lib/domain';
import type {
  DashboardSummary,
  StorageEngine,
  SubscriptionWithMetrics,
  WorkspaceRole,
  WorkspaceSession,
} from '@/lib/types';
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
};

const DEFAULT_FILTERS: TableFilters = {
  q: '',
  status: 'all',
  category: 'all',
  cycle: 'all',
  sort: 'renewal_asc',
};

interface SubscriptionsApiPayload {
  subscriptions: SubscriptionWithMetrics[];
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
  const [summary, setSummary] = useState<DashboardSummary>(EMPTY_SUMMARY);
  const [storageEngine, setStorageEngine] = useState<StorageEngine>('sqlite');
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

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm">
              SL
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900">SubLedger</h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                  Veltro Labs · Simulated Environment
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Software Subscription & Renewal Tracker
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Role Switcher */}
            <div
              role="group"
              aria-label="Workspace role switcher"
              className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5"
            >
              <button
                type="button"
                disabled={switchingRole}
                onClick={() => void handleRoleSwitch('admin')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                  session?.role === 'admin'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                Admin · Nadia
              </button>
              <button
                type="button"
                disabled={switchingRole}
                onClick={() => void handleRoleSwitch('viewer')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                  session?.role === 'viewer'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldOff className="h-3.5 w-3.5 text-amber-600" />
                Viewer · Read-Only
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              {canCreate ? <Plus className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              Record Subscription
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Viewer Role Notice */}
        {session?.role === 'viewer' && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <div className="flex items-center gap-2.5">
              <Lock className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <strong>Viewer Mode Active ({session.user.name}):</strong> Read-only access is
                enforced in both the UI and server API routes (<code>403 Forbidden</code> on write
                requests).
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleRoleSwitch('admin')}
              className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
            >
              Switch to Admin
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <section
          aria-label="Subscription spend and renewal summary"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Monthly Recurring Spend
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <DollarSign className="h-4 w-4" />
              </div>
            </div>
            <p className="tabular-nums mt-3 text-2xl font-bold text-slate-900">
              {formatCurrency(summary.monthlySpendUsd, 'USD')}
            </p>
            <p className="tabular-nums mt-1 text-xs text-slate-500">
              {formatCurrency(summary.annualSpendUsd, 'USD')} annualized run rate
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Active Subscriptions
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Layers className="h-4 w-4" />
              </div>
            </div>
            <p className="tabular-nums mt-3 text-2xl font-bold text-slate-900">
              {summary.activeCount + summary.trialCount}
            </p>
            <p className="tabular-nums mt-1 text-xs text-slate-500">
              {summary.totalSeats} total seats · {summary.trialCount} trial · {summary.cancelledCount}{' '}
              cancelled
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Renewing Within 30 Days
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                <CalendarClock className="h-4 w-4" />
              </div>
            </div>
            <p className="tabular-nums mt-3 text-2xl font-bold text-slate-900">
              {summary.dueWithin30DaysCount}
            </p>
            <p className="tabular-nums mt-1 text-xs text-slate-500">
              {formatCurrency(summary.renewing30DaysSpendUsd, 'USD')} upcoming bill value
            </p>
          </div>

          <div
            className={`rounded-xl border p-5 shadow-sm ${
              urgentCount > 0
                ? 'border-rose-200 bg-rose-50/40'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Urgent Renewals (≤ 7d)
              </span>
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                  urgentCount > 0
                    ? 'bg-rose-100 text-rose-600'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                <BellRing className="h-4 w-4" />
              </div>
            </div>
            <p
              className={`tabular-nums mt-3 text-2xl font-bold ${
                urgentCount > 0 ? 'text-rose-700' : 'text-slate-900'
              }`}
            >
              {urgentCount}
            </p>
            <p className="tabular-nums mt-1 text-xs text-slate-600">
              {summary.overdueCount} overdue · {summary.dueWithin7DaysCount} due within 7 days
            </p>
          </div>
        </section>

        {/* Upcoming Renewals Radar */}
        <RenewalRadar
          items={subscriptions}
          canEdit={canEdit}
          renewingId={renewingId}
          onRenew={(sub) => void handleRenew(sub)}
        />

        {/* Directory Table */}
        <SubscriptionTable
          subscriptions={subscriptions}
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

      {/* Footer */}
      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs text-slate-500 sm:px-6 lg:px-8">
        <span>
          Assessment FS-023 · Veltro Labs Standalone Prototype · Synthetic Records Only (No PII)
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-slate-700">
          <Database className="h-3.5 w-3.5 text-indigo-600" />
          Storage: {STORAGE_LABEL_MAP[storageEngine]}
        </span>
      </footer>

      {/* Create / Edit Modal */}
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
        description="This removes every record from storage while preserving initialization metadata, allowing you to verify that the empty state persists across full browser reloads. You can restore the 9 sample records anytime."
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
          className={`fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.kind === 'success'
              ? 'border-emerald-200 bg-white text-slate-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
