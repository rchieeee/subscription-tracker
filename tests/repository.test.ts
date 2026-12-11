import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SqliteSubscriptionRepository } from '@/lib/repositories/sqlite';

describe('SqliteSubscriptionRepository Persistence & Empty-State Behavior', () => {
  let tmpDir: string;
  let dbPath: string;
  let repo: SqliteSubscriptionRepository;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'subledger-repo-test-'));
    dbPath = path.join(tmpDir, 'test-subscriptions.db');
    repo = new SqliteSubscriptionRepository(dbPath);
  });

  afterEach(() => {
    try {
      repo.close();
    } catch {
      // Ignore already-closed db
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('seeds 9 synthetic records on first initialization with zero real PII', async () => {
    const records = await repo.list();
    expect(records.length).toBe(9);
    expect(await repo.isSeeded()).toBe(true);

    const serialized = JSON.stringify(records).toLowerCase();
    expect(serialized).not.toContain('@gmail.com');
    expect(serialized).not.toContain('service_role');
  });

  it('persists created and updated records across repository restarts (simulated reload)', async () => {
    await repo.ensureInitialized();
    const created = await repo.create({
      name: 'Datadog APM',
      vendor: 'Datadog Cloud',
      category: 'Analytics',
      billingCycle: 'annual',
      cost: 3600,
      currency: 'USD',
      seats: 20,
      renewalDate: '2027-01-15',
      status: 'active',
      autoRenew: true,
      department: 'Platform Engineering',
      ownerName: 'Marcus Hale',
      notes: 'Synthetic APM monitoring workspace',
    });

    await repo.update(created.id, { seats: 25, cost: 4200 });
    repo.close();

    // Reopen fresh instance against the same SQLite file
    repo = new SqliteSubscriptionRepository(dbPath);
    const reloaded = await repo.getById(created.id);
    expect(reloaded).not.toBeNull();
    expect(reloaded?.name).toBe('Datadog APM');
    expect(reloaded?.seats).toBe(25);
    expect(reloaded?.cost).toBe(4200);
    expect((await repo.list()).length).toBe(10);
  });

  it('preserves empty state across reloads after clearAll and restores cleanly with resetSeed', async () => {
    await repo.ensureInitialized();
    await repo.clearAll();
    expect(await repo.list()).toEqual([]);
    repo.close();

    // Simulate server/app reload on an intentionally cleared database
    repo = new SqliteSubscriptionRepository(dbPath);
    const afterReload = await repo.list();
    expect(afterReload).toEqual([]);
    expect(await repo.isSeeded()).toBe(true);

    const restored = await repo.resetSeed();
    expect(restored.length).toBe(9);
  });
});
