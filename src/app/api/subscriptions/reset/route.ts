import { NextResponse } from 'next/server';
import { handleRouteError, jsonError, parseJsonBody } from '@/lib/api-helpers';
import { requireAdminFromRequest } from '@/lib/auth';
import { getRepository } from '@/lib/repositories';
import { formatZodErrors, resetActionSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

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

    const parsed = resetActionSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return jsonError(400, 'Invalid reset mode. Expected "seed" or "clear".', {
        fieldErrors: formatZodErrors(parsed.error),
      });
    }

    const repo = getRepository();
    if (parsed.data.mode === 'clear') {
      await repo.clearAll();
      return NextResponse.json({ mode: 'clear', count: 0 });
    }

    const records = await repo.resetSeed();
    return NextResponse.json({ mode: 'seed', count: records.length });
  } catch (error) {
    return handleRouteError(error, 'POST /api/subscriptions/reset');
  }
}
