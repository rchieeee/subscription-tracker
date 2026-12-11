import { NextResponse } from 'next/server';

export function jsonError(
  status: number,
  error: string,
  extra?: Record<string, unknown>
): NextResponse {
  return NextResponse.json(
    {
      error,
      ...extra,
    },
    { status }
  );
}

export async function parseJsonBody(
  request: Request
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: jsonError(400, 'Malformed JSON request body'),
    };
  }
}

export function handleRouteError(error: unknown, context: string): NextResponse {
  console.error(`[API:${context}]`, error);
  const message =
    error instanceof Error ? error.message : 'An unexpected internal error occurred';
  return jsonError(500, message);
}
