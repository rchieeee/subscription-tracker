import fs from 'node:fs';
import path from 'node:path';
import { buildSyntheticSeedRecords } from '../seed-data';
import type {
  Subscription,
  SubscriptionCreateInput,
  SubscriptionUpdateInput,
} from '../types';
import type { SubscriptionRepository } from './types';

interface JsonStoreState {
  nextId: number;
  seeded: boolean;
  records: Subscription[];
}

export class JsonFileSubscriptionRepository implements SubscriptionRepository {
  public readonly engine = 'json' as const;
  private readonly filePath: string;
  private initPromise: Promise<void> | null = null;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  public ensureInitialized(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.initializeFile().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    return this.initPromise;
  }

  private async initializeFile(): Promise<void> {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (fs.existsSync(this.filePath)) {
      return;
    }

    const now = new Date().toISOString();
    const seed = buildSyntheticSeedRecords();
    const records: Subscription[] = seed.map((item, idx) => ({
      ...item,
      id: idx + 1,
      createdAt: now,
      updatedAt: now,
    }));

    this.writeState({
      nextId: records.length + 1,
      seeded: true,
      records,
    });
  }

  private readState(): JsonStoreState {
    const raw = fs.readFileSync(this.filePath, 'utf8');
    return JSON.parse(raw) as JsonStoreState;
  }

  private writeState(state: JsonStoreState): void {
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  public async list(): Promise<Subscription[]> {
    await this.ensureInitialized();
    const state = this.readState();
    return [...state.records].sort((a, b) =>
      a.renewalDate === b.renewalDate ? a.id - b.id : a.renewalDate.localeCompare(b.renewalDate)
    );
  }

  public async getById(id: number): Promise<Subscription | null> {
    await this.ensureInitialized();
    const state = this.readState();
    return state.records.find((item) => item.id === id) ?? null;
  }

  public async create(input: SubscriptionCreateInput): Promise<Subscription> {
    await this.ensureInitialized();
    const state = this.readState();
    const now = new Date().toISOString();
    const record: Subscription = {
      ...input,
      id: state.nextId,
      createdAt: now,
      updatedAt: now,
    };
    state.nextId += 1;
    state.records.push(record);
    this.writeState(state);
    return record;
  }

  public async update(id: number, input: SubscriptionUpdateInput): Promise<Subscription | null> {
    await this.ensureInitialized();
    const state = this.readState();
    const idx = state.records.findIndex((item) => item.id === id);
    if (idx === -1) {
      return null;
    }

    const current = state.records[idx];
    const updated: Subscription = {
      ...current,
      ...input,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString(),
    };
    state.records[idx] = updated;
    this.writeState(state);
    return updated;
  }

  public async delete(id: number): Promise<boolean> {
    await this.ensureInitialized();
    const state = this.readState();
    const nextRecords = state.records.filter((item) => item.id !== id);
    if (nextRecords.length === state.records.length) {
      return false;
    }
    state.records = nextRecords;
    this.writeState(state);
    return true;
  }

  public async clearAll(): Promise<void> {
    await this.ensureInitialized();
    const state = this.readState();
    state.records = [];
    state.seeded = true;
    this.writeState(state);
  }

  public async resetSeed(): Promise<Subscription[]> {
    await this.ensureInitialized();
    const state = this.readState();
    const now = new Date().toISOString();
    const seed = buildSyntheticSeedRecords();
    let nextId = state.nextId;
    const records: Subscription[] = seed.map((item) => ({
      ...item,
      id: nextId++,
      createdAt: now,
      updatedAt: now,
    }));
    this.writeState({
      nextId,
      seeded: true,
      records,
    });
    return this.list();
  }

  public async isSeeded(): Promise<boolean> {
    await this.ensureInitialized();
    return this.readState().seeded;
  }
}
