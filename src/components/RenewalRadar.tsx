'use client';

import { Lock, RotateCw } from 'lucide-react';
import {
  formatCountdownLabel,
  formatCurrency,
  formatDisplayDate,
} from '@/lib/domain';
import type { SubscriptionWithMetrics } from '@/lib/types';
import { CYCLE_SHORT_MAP, URGENCY_META } from './ui-helpers';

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
  return (
    <section
      aria-label="Upcoming renewals queue"
      className="flex h-full flex-col rounded-lg border border-[#E6E4DD] bg-white"
    >
      <div className="flex items-center justify-between border-b border-[#E6E4DD] px-5 py-3.5">
        <div>
          <h2 className="text-balance text-[13px] font-semibold text-[#141413]">
            Upcoming Renewals Queue
          </h2>
          <p className="mt-0.5 text-pretty text-xs text-[#65625B]">
            Next {items.length} active or trial contracts approaching billing
          </p>
        </div>
        <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#65625B]">
          Soonest first
        </span>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 items-center justify-center px-5 py-10 text-pretty text-xs text-[#65625B]">
          No active or trial renewals queued.
        </div>
      ) : (
        <div className="flex-1 divide-y divide-[#E6E4DD]">
          {items.map((item) => {
            const urgencyMeta = URGENCY_META[item.urgency];
            const isRenewing = renewingId === item.id;
            const countdownText = formatCountdownLabel(item.daysUntilRenewal, item.status);

            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors duration-150 hover:bg-[#FAF9F6] sm:flex-nowrap"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${urgencyMeta.dotColor}`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[13.5px] font-semibold text-[#141413]">
                        {item.name}
                      </p>
                      <span className="hidden rounded border border-[#E6E4DD] bg-[#FAF9F6] px-1.5 py-0.5 text-[10px] font-medium text-[#57554E] sm:inline-block">
                        {item.autoRenew ? 'Auto' : 'Manual'}
                      </span>
                    </div>
                    <p className="truncate text-xs text-[#65625B]">
                      {item.vendor} · {item.ownerName}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4 sm:gap-5">
                  <div className="text-right">
                    <p className="tabular-nums text-xs font-medium text-[#141413]">
                      {formatDisplayDate(item.renewalDate)}
                    </p>
                    <p className={`text-[11px] font-medium ${urgencyMeta.textColor}`}>
                      {countdownText}
                    </p>
                  </div>

                  <div className="w-24 text-right">
                    <p className="tabular-nums text-[13.5px] font-semibold text-[#141413]">
                      {formatCurrency(item.cost, item.currency)}
                    </p>
                    <p className="text-[11px] text-[#65625B]">
                      {CYCLE_SHORT_MAP[item.billingCycle]} · {item.seats} seats
                    </p>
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
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#D5D2C9] bg-white px-2.5 text-xs font-medium text-[#141413] transition-colors duration-150 hover:border-[#141413] hover:bg-[#141413] hover:text-white disabled:cursor-not-allowed disabled:border-[#E6E4DD] disabled:bg-[#FAF9F6] disabled:text-[#8A877F] disabled:hover:border-[#E6E4DD] disabled:hover:bg-[#FAF9F6] disabled:hover:text-[#8A877F]"
                  >
                    {canEdit ? (
                      <RotateCw className={`size-3 ${isRenewing ? 'animate-spin' : ''}`} />
                    ) : (
                      <Lock className="size-3" />
                    )}
                    {isRenewing ? 'Renewing' : 'Renew'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
