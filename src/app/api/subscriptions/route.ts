import { NextResponse } from 'next/server';
import { handleRouteError, jsonError, parseJsonBody } from '@/lib/api-helpers';
import { requireAdminFromRequest } from '@/lib/auth';
import { computeSummary, enrichSubscription } from '@/lib/domain';
import { getRepository } from '@/lib/repositories';
import type { SubscriptionWithMetrics } from '@/lib/types';
import { formatZodErrors, subscriptionCreateSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

function sortSubscriptions(items: SubscriptionWithMetrics[], sortBy: string): SubscriptionWithMetrics[] {
  const copy = [...items];
  switch (sortBy) {
    case 'renewal_desc':
      return copy.sort((a, b) =>
        b.renewalDate === a.renewalDate ? b.id - a.id : b.renewalDate.localeCompare(a.renewalDate)
      );
    case 'cost_desc':
      return copy.sort((a, b) => b.monthlyCostUsd - a.monthlyCostUsd || a.id - b.id);
    case 'cost_asc':
      return copy.sort((a, b) => a.monthlyCostUsd - b.monthlyCostUsd || a.id - b.id);
    case 'name_asc':
      return copy.sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
    case 'renewal_asc':
    default:
      return copy.sort((a, b) =>
        a.renewalDate === b.renewalDate ? a.id - b.id : a.renewalDate.localeCompare(b.renewalDate)
      );
  }
}

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const repo = getRepository();
    const rawRecords = await repo.list();
    const allEnriched = rawRecords.map((item) => enrichSubscription(item));
    const summary = computeSummary(allEnriched);

    const { searchParams } = new URL(request.url);
    const query = (searchParams.get('q') ?? '').trim().toLowerCase();
    const statusFilter = searchParams.get('status') ?? 'all';
    const categoryFilter = searchParams.get('category') ?? 'all';
    const cycleFilter = searchParams.get('cycle') ?? 'all';
    const urgencyFilter = searchParams.get('urgency') ?? 'all';
    const sortBy = searchParams.get('sort') ?? 'renewal_asc';

    const filtered = allEnriched.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (cycleFilter !== 'all' && item.billingCycle !== cycleFilter) {
        return false;
      }
      if (urgencyFilter !== 'all') {
        if (urgencyFilter === 'urgent') {
          if (
            item.urgency !== 'overdue' &&
            item.urgency !== 'due_today' &&
            item.urgency !== 'due_soon'
          ) {
            return false;
          }
        } else if (item.urgency !== urgencyFilter) {
          return false;
        }
      }
      if (query) {
        const haystack = [
          item.name,
          item.vendor,
          item.category,
          item.department,
          item.ownerName,
          item.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    });

    const sorted = sortSubscriptions(filtered, sortBy);
    const upcomingRenewals = [...allEnriched]
      .filter((item) => item.status === 'active' || item.status === 'trial')
      .sort((a, b) => a.daysUntilRenewal - b.daysUntilRenewal || a.id - b.id)
      .slice(0, 4);
    const seeded = await repo.isSeeded();

    return NextResponse.json({
      subscriptions: sorted,
      upcomingRenewals,
      summary,
      meta: {
        storage: repo.engine,
        totalCount: allEnriched.length,
        filteredCount: sorted.length,
        seeded,
      },
    });
  } catch (error) {
    return handleRouteError(error, 'GET /api/subscriptions');
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const auth = requireAdminFromRequest(request);
    if (!auth.ok) {
      return jsonError(auth.status, auth.error);
    }

    const bodyResult = await parseJsonBody(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = subscriptionCreateSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return jsonError(400, 'Validation failed. Please review the highlighted fields.', {
        fieldErrors: formatZodErrors(parsed.error),
      });
    }

    const repo = getRepository();
    const created = await repo.create(parsed.data);

    return NextResponse.json(
      {
        subscription: enrichSubscription(created),
      },
      { status: 201 }
    );
  } catch (error) {
    return handleRouteError(error, 'POST /api/subscriptions');
  }
}
