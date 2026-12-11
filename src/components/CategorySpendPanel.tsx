'use client';

import { formatCurrency } from '@/lib/domain';
import type { CategorySpendItem } from '@/lib/types';
import { CATEGORY_BAR_COLORS } from './ui-helpers';

interface CategorySpendPanelProps {
  items: CategorySpendItem[];
  activeCategory: string;
  onSelectCategory: (category: string) => void;
}

export function CategorySpendPanel({
  items,
  activeCategory,
  onSelectCategory,
}: CategorySpendPanelProps) {
  const maxSpend = items.length > 0 ? items[0].monthlySpendUsd : 0;

  return (
    <section
      aria-label="Monthly spend by category"
      className="flex h-full flex-col rounded-lg border border-[#E6E4DD] bg-white"
    >
      <div className="flex items-center justify-between border-b border-[#E6E4DD] px-5 py-3.5">
        <div>
          <h2 className="text-balance text-[13px] font-semibold text-[#141413]">
            Monthly Spend by Category
          </h2>
          <p className="mt-0.5 text-pretty text-xs text-[#65625B]">
            Active &amp; trial run rate · click a bar to filter
          </p>
        </div>
        {activeCategory !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className="text-xs font-medium text-[#0F766E] underline-offset-2 hover:underline"
          >
            Clear filter
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 items-center justify-center px-5 py-10 text-pretty text-xs text-[#65625B]">
          No active or trial spend to display.
        </div>
      ) : (
        <div className="flex-1 divide-y divide-[#F2F1EC] px-2 py-1.5">
          {items.map((item) => {
            const isSelected = activeCategory === item.category;
            const scaleRatio =
              maxSpend > 0 ? Math.max(0.06, Math.min(1, item.monthlySpendUsd / maxSpend)) : 0;
            const barColor = CATEGORY_BAR_COLORS[item.category] ?? '#141413';

            return (
              <button
                key={item.category}
                type="button"
                onClick={() =>
                  onSelectCategory(isSelected ? 'all' : item.category)
                }
                aria-pressed={isSelected}
                className={`group flex w-full flex-col gap-1.5 rounded-md px-3 py-2.5 text-left transition-colors duration-150 ${
                  isSelected
                    ? 'bg-[#F2F1EC] ring-1 ring-inset ring-[#141413]/20'
                    : 'hover:bg-[#FAF9F6]'
                }`}
              >
                <div className="flex w-full items-baseline justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: barColor }}
                    />
                    <span className="truncate font-medium text-[#141413]">
                      {item.category}
                    </span>
                    <span className="text-[11px] text-[#65625B]">
                      {item.count} {item.count === 1 ? 'tool' : 'tools'}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-baseline gap-2 tabular-nums">
                    <span className="font-semibold text-[#141413]">
                      {formatCurrency(item.monthlySpendUsd, 'USD')}
                    </span>
                    <span className="w-10 text-right text-[11px] text-[#65625B]">
                      {item.sharePercent.toFixed(0)}%
                    </span>
                  </div>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F2F1EC]">
                  <div
                    className="h-full w-full origin-left rounded-full transition-[transform,opacity] duration-200 ease-out"
                    style={{
                      transform: `scaleX(${scaleRatio})`,
                      backgroundColor: barColor,
                      opacity: activeCategory === 'all' || isSelected ? 1 : 0.35,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
