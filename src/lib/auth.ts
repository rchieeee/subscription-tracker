import crypto from 'node:crypto';
import type { WorkspaceRole, WorkspaceSession, WorkspaceUser } from './types';

export const ROLE_COOKIE_NAME = 'subledger_role';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const WORKSPACE_PERSONAS: Record<WorkspaceRole, WorkspaceUser> = {
  admin: {
    name: 'Nadia Chen',
    email: 'nadia.chen@veltro-demo.example',
    title: 'IT & Finance Lead',
  },
  viewer: {
    name: 'Rohan Mehta',
    email: 'rohan.mehta@veltro-demo.example',
    title: 'Engineering Auditor',
  },
};

function getSigningSecret(): string {
  return process.env.SESSION_SECRET || 'subledger-fs023-demo-signing-key-v1';
}

function computeHmac(value: string): string {
  return crypto.createHmac('sha256', getSigningSecret()).update(value).digest('base64url');
}

export function signRoleToken(role: WorkspaceRole): string {
  const sig = computeHmac(role);
  return `${role}.${sig}`;
}

export function verifyRoleToken(token: string | undefined): WorkspaceRole | null {
  if (!token) {
    return null;
  }
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) {
    return null;
  }
  const rolePart = token.slice(0, dotIdx);
  const sigPart = token.slice(dotIdx + 1);
  if (rolePart !== 'admin' && rolePart !== 'viewer') {
    return null;
  }
  if (!sigPart) {
    return null;
  }

  const expectedSig = computeHmac(rolePart);
  const providedBuf = Buffer.from(sigPart);
  const expectedBuf = Buffer.from(expectedSig);

  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  return rolePart;
}

export function buildSessionPayload(role: WorkspaceRole): WorkspaceSession {
  const isAdmin = role === 'admin';
  return {
    role,
    user: WORKSPACE_PERSONAS[role],
    permissions: {
      canCreate: isAdmin,
      canEdit: isAdmin,
      canDelete: isAdmin,
      canReset: isAdmin,
    },
  };
}

export function getRoleCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === 'production',
  };
}

export function parseCookieFromHeader(
  cookieHeader: string | null,
  cookieName: string
): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key === cookieName) {
      const rawVal = pair.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return undefined;
}

export type AdminAuthResult =
  | { ok: true; role: 'admin' }
  | { ok: false; status: 401 | 403; error: string };

export function requireAdminFromRequest(request: Request): AdminAuthResult {
  const rawToken = parseCookieFromHeader(request.headers.get('cookie'), ROLE_COOKIE_NAME);
  const role = verifyRoleToken(rawToken);

  if (!role) {
    return {
      ok: false,
      status: 401,
      error:
        'Workspace session cookie is missing or invalid. Initialize a session via /api/session first.',
    };
  }

  if (role !== 'admin') {
    return {
      ok: false,
      status: 403,
      error:
        'Forbidden: Viewer role has read-only access. Switch to Admin to modify subscriptions.',
    };
  }

  return { ok: true, role: 'admin' };
}
