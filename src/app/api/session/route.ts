import { NextResponse } from 'next/server';
import { handleRouteError, jsonError, parseJsonBody } from '@/lib/api-helpers';
import {
  buildSessionPayload,
  getRoleCookieOptions,
  parseCookieFromHeader,
  ROLE_COOKIE_NAME,
  signRoleToken,
  verifyRoleToken,
} from '@/lib/auth';
import { formatZodErrors, roleSwitchSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const rawToken = parseCookieFromHeader(request.headers.get('cookie'), ROLE_COOKIE_NAME);
    const verifiedRole = verifyRoleToken(rawToken);
    const role = verifiedRole ?? 'admin';

    const response = NextResponse.json(buildSessionPayload(role));
    if (!verifiedRole) {
      response.cookies.set(ROLE_COOKIE_NAME, signRoleToken(role), getRoleCookieOptions());
    }
    return response;
  } catch (error) {
    return handleRouteError(error, 'GET /api/session');
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const bodyResult = await parseJsonBody(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = roleSwitchSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return jsonError(400, 'Invalid workspace role requested', {
        fieldErrors: formatZodErrors(parsed.error),
      });
    }

    const { role } = parsed.data;
    const response = NextResponse.json(buildSessionPayload(role));
    response.cookies.set(ROLE_COOKIE_NAME, signRoleToken(role), getRoleCookieOptions());
    return response;
  } catch (error) {
    return handleRouteError(error, 'POST /api/session');
  }
}
