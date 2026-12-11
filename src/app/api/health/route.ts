import { NextResponse } from 'next/server';
import { handleRouteError } from '@/lib/api-helpers';
import { getRepository } from '@/lib/repositories';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  try {
    const repo = getRepository();
    await repo.ensureInitialized();
    const records = await repo.list();

    return NextResponse.json({
      status: 'ok',
      storage: repo.engine,
      recordCount: records.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return handleRouteError(error, 'GET /api/health');
  }
}
