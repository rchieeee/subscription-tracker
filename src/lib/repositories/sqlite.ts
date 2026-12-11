import fs from 'node:fs';
import path from 'node:path';
import { buildSyntheticSeedRecords } from '../seed-data';
import type {
  BillingCycle,
  Currency,
  Subscription,
  SubscriptionCategory,
  SubscriptionCreateInput,
  SubscriptionStatus,
  SubscriptionUpdateInput,
} from '../types';
import type { SubscriptionRepository } from './types';

interface SqliteStatement {
  run(...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
}

interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
  close(): void;
}

type DatabaseSyncConstructor = new (location: string) => SqliteDatabase;

function loadNodeSqliteConstructor(): DatabaseSyncConstructor {
  const builtinName = ['node', 'sqlite'].join(':');
  const getBuiltin = (
    process as unknown as { getBuiltinModule?: (id: string) => unknown }
  ).getBuiltinModule;

  if (typeof getBuiltin !== 'function') {
    throw new Error('process.getBuiltinModule is unavailable in this Node runtime.');
  }

  const mod = getBuiltin(builtinName) as
    | { DatabaseSync?: DatabaseSyncConstructor }
    | undefined;

  if (!mod || typeof mod.DatabaseSync !== 'function') {
    throw new Error('Built-in node:sqlite DatabaseSync is unavailable in this Node runtime.');
  }
  return mod.DatabaseSync;
}

function mapSqliteRow(row: Record<string, unknown>): Subscription {
  return {
    id: Number(row.id),
    name: String(row.name),
    vendor: String(row.vendor),
    category: String(row.category) as SubscriptionCategory,
    billingCycle: String(row.billing_cycle) as BillingCycle,
    cost: Number(row.cost),
    currency: String(row.currency) as Currency,
    seats: Number(row.seats),
    renewalDate: String(row.renewal_date),
    status: String(row.status) as SubscriptionStatus,
    autoRenew: Number(row.auto_renew) === 1,
    department: String(row.department),
    ownerName: String(row.owner_name),
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export class SqliteSubscriptionRepository implements SubscriptionRepository {
  public readonly engine = 'sqlite' as const;
  private readonly db: SqliteDatabase;
  private initPromise: Promise<void> | null = null;

  constructor(dbPath: string) {
    const DatabaseSync = loadNodeSqliteConstructor();
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    if (dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
    this.db.exec('PRAGMA foreign_keys = ON;');
  }

  public ensureInitialized(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.initializeSync().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    return this.initPromise;
  }

  private async initializeSync(): Promise<void> {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS subscriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        vendor TEXT NOT NULL,
        category TEXT NOT NULL CHECK (category IN ('Engineering', 'Design', 'Infrastructure', 'Productivity', 'Security', 'Analytics', 'Operations')),
        billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'quarterly', 'annual')),
        cost REAL NOT NULL CHECK (cost >= 0 AND cost <= 1000000),
        currency TEXT NOT NULL CHECK (currency IN ('USD', 'EUR', 'GBP', 'INR')),
        seats INTEGER NOT NULL CHECK (seats >= 1 AND seats <= 10000),
        renewal_date TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('active', 'trial', 'paused', 'cancelled')),
        auto_renew INTEGER NOT NULL CHECK (auto_renew IN (0, 1)),
        department TEXT NOT NULL,
        owner_name TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_subscriptions_renewal_date ON subscriptions (renewal_date);
      CREATE INDEX IF NOT EXISTS idx_subscriptions_status_renewal ON subscriptions (status, renewal_date);
      CREATE INDEX IF NOT EXISTS idx_subscriptions_category ON subscriptions (category);

      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    const seedFlag = this.db
      .prepare('SELECT value FROM app_meta WHERE key = ?')
      .get('initialized_seed');

    if (!seedFlag || seedFlag.value !== 'true') {
      this.insertSeedBatch();
    }
  }

  private insertSeedBatch(): void {
    const now = new Date().toISOString();
    const seedRecords = buildSyntheticSeedRecords();

    const insertStmt = this.db.prepare(`
      INSERT INTO subscriptions (
        name, vendor, category, billing_cycle, cost, currency,
        seats, renewal_date, status, auto_renew, department, owner_name,
        notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const upsertMetaStmt = this.db.prepare(`
      INSERT INTO app_meta (key, value, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);

    this.db.exec('BEGIN');
    try {
      for (const item of seedRecords) {
        insertStmt.run(
          item.name,
          item.vendor,
          item.category,
          item.billingCycle,
          item.cost,
          item.currency,
          item.seats,
          item.renewalDate,
          item.status,
          item.autoRenew ? 1 : 0,
          item.department,
          item.ownerName,
          item.notes,
          now,
          now
        );
      }
      upsertMetaStmt.run('initialized_seed', 'true', now);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  public async list(): Promise<Subscription[]> {
    await this.ensureInitialized();
    const rows = this.db
      .prepare('SELECT * FROM subscriptions ORDER BY renewal_date ASC, id ASC')
      .all();
    return rows.map(mapSqliteRow);
  }

  public async getById(id: number): Promise<Subscription | null> {
    await this.ensureInitialized();
    const row = this.db.prepare('SELECT * FROM subscriptions WHERE id = ?').get(id);
    return row ? mapSqliteRow(row) : null;
  }

  public async create(input: SubscriptionCreateInput): Promise<Subscription> {
    await this.ensureInitialized();
    const now = new Date().toISOString();
    const result = this.db
      .prepare(`
        INSERT INTO subscriptions (
          name, vendor, category, billing_cycle, cost, currency,
          seats, renewal_date, status, auto_renew, department, owner_name,
          notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        input.name,
        input.vendor,
        input.category,
        input.billingCycle,
        input.cost,
        input.currency,
        input.seats,
        input.renewalDate,
        input.status,
        input.autoRenew ? 1 : 0,
        input.department,
        input.ownerName,
        input.notes,
        now,
        now
      );

    const created = await this.getById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Failed to retrieve newly created subscription record.');
    }
    return created;
  }

  public async update(id: number, input: SubscriptionUpdateInput): Promise<Subscription | null> {
    await this.ensureInitialized();
    const existing = await this.getById(id);
    if (!existing) {
      return null;
    }

    const now = new Date().toISOString();
    const merged: SubscriptionCreateInput = {
      name: input.name ?? existing.name,
      vendor: input.vendor ?? existing.vendor,
      category: input.category ?? existing.category,
      billingCycle: input.billingCycle ?? existing.billingCycle,
      cost: input.cost ?? existing.cost,
      currency: input.currency ?? existing.currency,
      seats: input.seats ?? existing.seats,
      renewalDate: input.renewalDate ?? existing.renewalDate,
      status: input.status ?? existing.status,
      autoRenew: input.autoRenew ?? existing.autoRenew,
      department: input.department ?? existing.department,
      ownerName: input.ownerName ?? existing.ownerName,
      notes: input.notes ?? existing.notes,
    };

    this.db
      .prepare(`
        UPDATE subscriptions
        SET
          name = ?,
          vendor = ?,
          category = ?,
          billing_cycle = ?,
          cost = ?,
          currency = ?,
          seats = ?,
          renewal_date = ?,
          status = ?,
          auto_renew = ?,
          department = ?,
          owner_name = ?,
          notes = ?,
          updated_at = ?
        WHERE id = ?
      `)
      .run(
        merged.name,
        merged.vendor,
        merged.category,
        merged.billingCycle,
        merged.cost,
        merged.currency,
        merged.seats,
        merged.renewalDate,
        merged.status,
        merged.autoRenew ? 1 : 0,
        merged.department,
        merged.ownerName,
        merged.notes,
        now,
        id
      );

    return this.getById(id);
  }

  public async delete(id: number): Promise<boolean> {
    await this.ensureInitialized();
    const result = this.db.prepare('DELETE FROM subscriptions WHERE id = ?').run(id);
    return result.changes > 0;
  }

  public async clearAll(): Promise<void> {
    await this.ensureInitialized();
    const now = new Date().toISOString();
    this.db.exec('BEGIN');
    try {
      this.db.prepare('DELETE FROM subscriptions').run();
      this.db
        .prepare(`
          INSERT INTO app_meta (key, value, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
        `)
        .run('initialized_seed', 'true', now);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  public async resetSeed(): Promise<Subscription[]> {
    await this.ensureInitialized();
    this.db.prepare('DELETE FROM subscriptions').run();
    this.insertSeedBatch();
    return this.list();
  }

  public async isSeeded(): Promise<boolean> {
    await this.ensureInitialized();
    const row = this.db
      .prepare('SELECT value FROM app_meta WHERE key = ?')
      .get('initialized_seed');
    return row?.value === 'true';
  }

  public close(): void {
    this.db.close();
  }
}
