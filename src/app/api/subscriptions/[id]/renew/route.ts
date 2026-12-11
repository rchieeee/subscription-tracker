import { NextResponse } from 'next/server';
import { handleRouteError, jsonError } from '@/lib/api-helpers';
import { requireAdminFromRequest } from '@/lib/auth';
import { advanceRenewalDate, enrichSubscription } from '@/lib/domain';
import { getRepository } from '@/lib/repositories';
import { parsePositiveIntId } from '@/lib/validation';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext): Promise<NextResponse> {
  try {
    const auth = requireAdminFromRequest(request);
    if (!auth.ok) {
      return jsonError(auth.status, auth.error);
    }

    const { id: rawId } = await context.params;
    const id = parsePositiveIntId(rawId);
    if (!id) {
      return jsonError(400, 'Subscription ID must be a positive integer');
    }

    const repo = getRepository();
    const existing = await repo.getById(id);
    if (!existing) {
      return jsonError(404, `Subscription #${id} was not found`);
    }

    const nextRenewalDate = advanceRenewalDate(existing.renewalDate, existing.billingCycle);
    const nextStatus = existing.status === 'trial' ? 'active' : existing.status;

    const updated = await repo.update(id, {
      renewalDate: nextRenewalDate,
      status: nextStatus,
    });

    if (!updated) {
      return jsonError(404, `Subscription #${id} was not found`);
    }

    return NextResponse.json({ subscription: enrichSubscription(updated) });
  } catch (error) {
    return handleRouteError(error, 'POST /api/subscriptions/[id]/renew');
  }
}
