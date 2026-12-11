import { NextResponse } from 'next/server';
import { handleRouteError, jsonError, parseJsonBody } from '@/lib/api-helpers';
import { requireAdminFromRequest } from '@/lib/auth';
import { enrichSubscription } from '@/lib/domain';
import { getRepository } from '@/lib/repositories';
import {
  formatZodErrors,
  parsePositiveIntId,
  subscriptionUpdateSchema,
} from '@/lib/validation';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext): Promise<NextResponse> {
  try {
    const { id: rawId } = await context.params;
    const id = parsePositiveIntId(rawId);
    if (!id) {
      return jsonError(400, 'Subscription ID must be a positive integer');
    }

    const repo = getRepository();
    const record = await repo.getById(id);
    if (!record) {
      return jsonError(404, `Subscription #${id} was not found`);
    }

    return NextResponse.json({ subscription: enrichSubscription(record) });
  } catch (error) {
    return handleRouteError(error, 'GET /api/subscriptions/[id]');
  }
}

export async function PATCH(request: Request, context: RouteContext): Promise<NextResponse> {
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

    const bodyResult = await parseJsonBody(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = subscriptionUpdateSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return jsonError(400, 'Validation failed. Please review the highlighted fields.', {
        fieldErrors: formatZodErrors(parsed.error),
      });
    }

    const repo = getRepository();
    const updated = await repo.update(id, parsed.data);
    if (!updated) {
      return jsonError(404, `Subscription #${id} was not found`);
    }

    return NextResponse.json({ subscription: enrichSubscription(updated) });
  } catch (error) {
    return handleRouteError(error, 'PATCH /api/subscriptions/[id]');
  }
}

export async function DELETE(request: Request, context: RouteContext): Promise<NextResponse> {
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
    const deleted = await repo.delete(id);
    if (!deleted) {
      return jsonError(404, `Subscription #${id} was not found`);
    }

    return NextResponse.json({ deletedId: id });
  } catch (error) {
    return handleRouteError(error, 'DELETE /api/subscriptions/[id]');
  }
}
