import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GET as getHealth } from '@/app/api/health/route';
import { GET as getSession, POST as postSession } from '@/app/api/session/route';
import {
  DELETE as deleteSubscription,
  GET as getSubscriptionById,
  PATCH as patchSubscription,
} from '@/app/api/subscriptions/[id]/route';
import { POST as renewSubscription } from '@/app/api/subscriptions/[id]/renew/route';
import { POST as resetSubscriptions } from '@/app/api/subscriptions/reset/route';
import {
  GET as getSubscriptions,
  POST as createSubscription,
} from '@/app/api/subscriptions/route';
import { resetRepositoryCache } from '@/lib/repositories';

function extractRoleCookie(response: Response): string {
  const setCookie = response.headers.get('set-cookie');
  if (!setCookie) {
    throw new Error('Expected Set-Cookie header in response');
  }
  return setCookie.split(';')[0];
}

describe('REST API Integration, Validation & RBAC Security', () => {
  let tmpDir: string;
  let prevSqlitePath: string | undefined;
  let prevForceLocal: string | undefined;
  let adminCookie: string;
  let viewerCookie: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'subledger-api-test-'));
    prevSqlitePath = process.env.SQLITE_DB_PATH;
    prevForceLocal = process.env.FORCE_LOCAL_SQLITE;

    process.env.FORCE_LOCAL_SQLITE = 'true';
    process.env.SQLITE_DB_PATH = path.join(tmpDir, 'api-test.db');
    resetRepositoryCache();

    const adminRes = await postSession(
      new Request('http://localhost/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'admin' }),
      })
    );
    adminCookie = extractRoleCookie(adminRes);

    const viewerRes = await postSession(
      new Request('http://localhost/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'viewer' }),
      })
    );
    viewerCookie = extractRoleCookie(viewerRes);
  });

  afterAll(() => {
    resetRepositoryCache();
    if (prevSqlitePath === undefined) delete process.env.SQLITE_DB_PATH;
    else process.env.SQLITE_DB_PATH = prevSqlitePath;
    if (prevForceLocal === undefined) delete process.env.FORCE_LOCAL_SQLITE;
    else process.env.FORCE_LOCAL_SQLITE = prevForceLocal;

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('reports health status and initializes default admin session', async () => {
    const healthRes = await getHealth();
    expect(healthRes.status).toBe(200);
    const healthData = (await healthRes.json()) as {
      status: string;
      storage: string;
      recordCount: number;
    };
    expect(healthData.status).toBe('ok');
    expect(healthData.storage).toBe('sqlite');
    expect(healthData.recordCount).toBe(9);

    const sessionRes = await getSession(new Request('http://localhost/api/session'));
    expect(sessionRes.status).toBe(200);
    const sessionBody = (await sessionRes.json()) as { role: string };
    expect(sessionBody.role).toBe('admin');
    expect(sessionRes.headers.get('set-cookie')).toContain('subledger_role=');
  });

  it('rejects unauthenticated (401), tampered (401), and viewer (403) mutations', async () => {
    const validBody = JSON.stringify({
      name: 'Unauthorized Attempt',
      vendor: 'Test Vendor',
      category: 'Engineering',
      billingCycle: 'monthly',
      cost: 50,
      currency: 'USD',
      seats: 5,
      renewalDate: '2026-12-28',
      status: 'active',
      autoRenew: true,
      department: 'Engineering',
      ownerName: 'Nadia Chen',
      notes: '',
    });

    const noAuthRes = await createSubscription(
      new Request('http://localhost/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: validBody,
      })
    );
    expect(noAuthRes.status).toBe(401);

    const tamperedRes = await createSubscription(
      new Request('http://localhost/api/subscriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: 'subledger_role=admin.tampered-signature',
        },
        body: validBody,
      })
    );
    expect(tamperedRes.status).toBe(401);

    const viewerCreate = await createSubscription(
      new Request('http://localhost/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: viewerCookie },
        body: validBody,
      })
    );
    expect(viewerCreate.status).toBe(403);

    const viewerPatch = await patchSubscription(
      new Request('http://localhost/api/subscriptions/1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', cookie: viewerCookie },
        body: JSON.stringify({ cost: 999 }),
      }),
      { params: Promise.resolve({ id: '1' }) }
    );
    expect(viewerPatch.status).toBe(403);

    const viewerDelete = await deleteSubscription(
      new Request('http://localhost/api/subscriptions/1', {
        method: 'DELETE',
        headers: { cookie: viewerCookie },
      }),
      { params: Promise.resolve({ id: '1' }) }
    );
    expect(viewerDelete.status).toBe(403);

    const viewerRenew = await renewSubscription(
      new Request('http://localhost/api/subscriptions/1/renew', {
        method: 'POST',
        headers: { cookie: viewerCookie },
      }),
      { params: Promise.resolve({ id: '1' }) }
    );
    expect(viewerRenew.status).toBe(403);

    const viewerReset = await resetSubscriptions(
      new Request('http://localhost/api/subscriptions/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: viewerCookie },
        body: JSON.stringify({ mode: 'clear' }),
      })
    );
    expect(viewerReset.status).toBe(403);
  });

  it('rejects invalid inputs (400) and supports complete CRUD, renew, filter, and empty-state reset', async () => {
    // 1. Malformed JSON -> 400
    const badJsonRes = await createSubscription(
      new Request('http://localhost/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: adminCookie },
        body: '{invalid-json',
      })
    );
    expect(badJsonRes.status).toBe(400);

    // 2. Invalid field payload -> 400 with fieldErrors
    const invalidRes = await createSubscription(
      new Request('http://localhost/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: adminCookie },
        body: JSON.stringify({
          name: '',
          vendor: 'V',
          category: 'Engineering',
          billingCycle: 'monthly',
          cost: -15,
          currency: 'USD',
          seats: 0,
          renewalDate: '2026-02-30',
          status: 'active',
          autoRenew: true,
          department: 'Eng',
          ownerName: 'A',
        }),
      })
    );
    expect(invalidRes.status).toBe(400);
    const invalidBody = (await invalidRes.json()) as {
      fieldErrors: Record<string, string>;
    };
    expect(invalidBody.fieldErrors.name).toBeDefined();
    expect(invalidBody.fieldErrors.cost).toBeDefined();
    expect(invalidBody.fieldErrors.seats).toBeDefined();
    expect(invalidBody.fieldErrors.renewalDate).toBeDefined();

    // 3. Valid POST -> 201
    const createRes = await createSubscription(
      new Request('http://localhost/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: adminCookie },
        body: JSON.stringify({
          name: 'Sentry Business',
          vendor: 'Functional Software Inc.',
          category: 'Engineering',
          billingCycle: 'monthly',
          cost: 89,
          currency: 'USD',
          seats: 15,
          renewalDate: '2026-01-31',
          status: 'trial',
          autoRenew: true,
          department: 'Platform Engineering',
          ownerName: 'Nadia Chen',
          notes: 'Production error monitoring',
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createdPayload = (await createRes.json()) as {
      subscription: { id: number; name: string; renewalDate: string; status: string };
    };
    const createdId = createdPayload.subscription.id;
    expect(createdPayload.subscription.name).toBe('Sentry Business');

    // 4. Filtered GET finds created record
    const searchRes = await getSubscriptions(
      new Request('http://localhost/api/subscriptions?q=Sentry')
    );
    expect(searchRes.status).toBe(200);
    const searchData = (await searchRes.json()) as {
      subscriptions: Array<{ id: number; name: string }>;
      meta: { totalCount: number; filteredCount: number };
    };
    expect(searchData.meta.totalCount).toBe(10);
    expect(searchData.meta.filteredCount).toBe(1);
    expect(searchData.subscriptions[0].id).toBe(createdId);

    // 5. Partial PATCH preserves omitted fields
    const patchRes = await patchSubscription(
      new Request(`http://localhost/api/subscriptions/${createdId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', cookie: adminCookie },
        body: JSON.stringify({ cost: 129.5 }),
      }),
      { params: Promise.resolve({ id: String(createdId) }) }
    );
    expect(patchRes.status).toBe(200);
    const patchedData = (await patchRes.json()) as {
      subscription: { cost: number; notes: string; status: string };
    };
    expect(patchedData.subscription.cost).toBe(129.5);
    expect(patchedData.subscription.notes).toBe('Production error monitoring');
    expect(patchedData.subscription.status).toBe('trial');

    // 6. Renew promotes trial -> active and advances Jan 31 -> Feb 28
    const renewRes = await renewSubscription(
      new Request(`http://localhost/api/subscriptions/${createdId}/renew`, {
        method: 'POST',
        headers: { cookie: adminCookie },
      }),
      { params: Promise.resolve({ id: String(createdId) }) }
    );
    expect(renewRes.status).toBe(200);
    const renewedData = (await renewRes.json()) as {
      subscription: { renewalDate: string; status: string };
    };
    expect(renewedData.subscription.renewalDate).toBe('2026-02-28');
    expect(renewedData.subscription.status).toBe('active');

    // 7. Delete -> 200, followed by GET -> 404, invalid ID -> 400
    const deleteRes = await deleteSubscription(
      new Request(`http://localhost/api/subscriptions/${createdId}`, {
        method: 'DELETE',
        headers: { cookie: adminCookie },
      }),
      { params: Promise.resolve({ id: String(createdId) }) }
    );
    expect(deleteRes.status).toBe(200);

    const missingRes = await getSubscriptionById(
      new Request(`http://localhost/api/subscriptions/${createdId}`),
      { params: Promise.resolve({ id: String(createdId) }) }
    );
    expect(missingRes.status).toBe(404);

    const badIdRes = await getSubscriptionById(
      new Request('http://localhost/api/subscriptions/not-a-number'),
      { params: Promise.resolve({ id: 'not-a-number' }) }
    );
    expect(badIdRes.status).toBe(400);

    // 8. Clear all -> 0 records; Seed -> 9 records
    const clearRes = await resetSubscriptions(
      new Request('http://localhost/api/subscriptions/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: adminCookie },
        body: JSON.stringify({ mode: 'clear' }),
      })
    );
    expect(clearRes.status).toBe(200);

    const emptyListRes = await getSubscriptions(
      new Request('http://localhost/api/subscriptions')
    );
    const emptyListData = (await emptyListRes.json()) as {
      meta: { totalCount: number };
    };
    expect(emptyListData.meta.totalCount).toBe(0);

    const seedRes = await resetSubscriptions(
      new Request('http://localhost/api/subscriptions/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: adminCookie },
        body: JSON.stringify({ mode: 'seed' }),
      })
    );
    expect(seedRes.status).toBe(200);
    const seedBody = (await seedRes.json()) as { count: number };
    expect(seedBody.count).toBe(9);
  });
});
