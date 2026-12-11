'use client';

import { CalendarClock, Lock, RefreshCw, RotateCw } from 'lucide-react';
import {
  formatCountdownLabel,
  formatCurrency,
  formatDisplayDate,
} from '@/lib/domain';
import type { SubscriptionWithMetrics } from '@/lib/types';
import { CYCLE_SHORT_MAP, URGENCY_BADGE_MAP } from './ui-helpers';

interface RenewalRadarProps {
  items: SubscriptionWithMetrics[];
  canEdit: boolean;
  renewingId: number | null;
  onRenew: (sub: SubscriptionWithMetrics) => void;
}

export function RenewalRadar({
  items,
  canEdit,
  renewingId,
  onRenew,
}: RenewalRadarProps) {
  const radarItems = [...items]
    .filter((item) => item.status === 'active' || item.status === 'trial')
    .sort((a, b) => a.daysUntilRenewal - b.daysUntilRenewal || a.id - b.id)
    .slice(0, 4);

  if (radarItems.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Upcoming renewals radar"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <CalendarClock className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Upcoming Renewals Radar</h2>
            <p className="text-xs text-slate-500">
              Next {radarItems.length} active or trial subscriptions approaching renewal
            </p>
          </div>
        </div>
        <span className="text-xs font-medium text-slate-500">
          Sorted by soonest renewal date
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {radarItems.map((item) => {
          const urgencyMeta = URGENCY_BADGE_MAP[item.urgency];
          const isRenewing = renewingId === item.id;
          const countdownText = formatCountdownLabel(item.daysUntilRenewal, item.status);

          return (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 transition-colors hover:border-slate-300 hover:bg-white"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                    <p className="truncate text-xs text-slate-500">{item.vendor}</p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${urgencyMeta.className}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${urgencyMeta.dotClassName}`} />
                    {urgencyMeta.label}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <span className="tabular-nums text-base font-semibold text-slate-900">
                    {formatCurrency(item.cost, item.currency)}
                    <span className="text-xs font-normal text-slate-500">
                      {CYCLE_SHORT_MAP[item.billingCycle]}
                    </span>
                  </span>
                  <span className="text-xs font-medium text-slate-600">{countdownText}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-200/80 pt-2.5 text-xs">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="font-medium text-slate-700">
                    {formatDisplayDate(item.renewalDate)}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="inline-flex items-center gap-1">
                    <RefreshCw className="h-3 w-3 text-slate-400" />
                    {item.autoRenew ? 'Auto' : 'Manual'}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={!canEdit || isRenewing}
                  onClick={() => onRenew(item)}
                  title={
                    canEdit
                      ? `Advance renewal date by 1 ${item.billingCycle} cycle`
                      : 'Viewer role is read-only'
                  }
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent"
                >
                  {canEdit ? (
                    <RotateCw className={`h-3 w-3 ${isRenewing ? 'animate-spin' : ''}`} />
                  ) : (
                    <Lock className="h-3 w-3" />
                  )}
                  {isRenewing ? 'Renewing...' : 'Renew'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
