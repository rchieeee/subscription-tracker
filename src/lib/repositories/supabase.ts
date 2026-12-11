import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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

interface SupabaseSubscriptionRow {
  id: number;
  name: string;
  vendor: string;
  category: string;
  billing_cycle: string;
  cost: number | string;
  currency: string;
  seats: number;
  renewal_date: string;
  status: string;
  auto_renew: boolean;
  department: string;
  owner_name: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

function mapSupabaseRow(row: SupabaseSubscriptionRow): Subscription {
  return {
    id: Number(row.id),
    name: row.name,
    vendor: row.vendor,
    category: row.category as SubscriptionCategory,
    billingCycle: row.billing_cycle as BillingCycle,
    cost: Number(row.cost),
    currency: row.currency as Currency,
    seats: Number(row.seats),
    renewalDate: row.renewal_date,
    status: row.status as SubscriptionStatus,
    autoRenew: Boolean(row.auto_renew),
    department: row.department,
    ownerName: row.owner_name,
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toDbInsertPayload(input: SubscriptionCreateInput) {
  return {
    name: input.name,
    vendor: input.vendor,
    category: input.category,
    billing_cycle: input.billingCycle,
    cost: input.cost,
    currency: input.currency,
    seats: input.seats,
    renewal_date: input.renewalDate,
    status: input.status,
    auto_renew: input.autoRenew,
    department: input.department,
    owner_name: input.ownerName,
    notes: input.notes,
  };
}

export class SupabaseSubscriptionRepository implements SubscriptionRepository {
  public readonly engine = 'supabase' as const;
  private readonly client: SupabaseClient;
  private initPromise: Promise<void> | null = null;

  constructor(url: string, serviceRoleKey: string) {
    this.client = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  public ensureInitialized(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.initializeRemote().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    return this.initPromise;
  }

  private async initializeRemote(): Promise<void> {
    const { data, error } = await this.client
      .from('app_meta')
      .select('value')
      .eq('key', 'initialized_seed')
      .maybeSingle();

    if (error) {
      throw new Error(
        `Supabase initialization failed (${error.message}). Ensure supabase/migrations/20261212000000_init_subscriptions.sql has been applied.`
      );
    }

    if (!data || data.value !== 'true') {
      // Atomically claim initialization across concurrent serverless cold starts
      const { data: claimed, error: claimErr } = await this.client
        .from('app_meta')
        .upsert(
          { key: 'initialized_seed', value: 'true', updated_at: new Date().toISOString() },
          { onConflict: 'key', ignoreDuplicates: true }
        )
        .select('key');

      if (claimErr) {
        throw new Error(`Supabase initialization claim failed: ${claimErr.message}`);
      }

      if (Array.isArray(claimed) && claimed.length > 0) {
        const seed = buildSyntheticSeedRecords().map(toDbInsertPayload);
        const { error: insertErr } = await this.client.from('subscriptions').insert(seed);
        if (insertErr) {
          await this.client.from('app_meta').delete().eq('key', 'initialized_seed');
          throw new Error(`Supabase initial seed failed: ${insertErr.message}`);
        }
      }
    }
  }

  public async list(): Promise<Subscription[]> {
    await this.ensureInitialized();
    const { data, error } = await this.client
      .from('subscriptions')
      .select('*')
      .order('renewal_date', { ascending: true })
      .order('id', { ascending: true });

    if (error) {
      throw new Error(`Supabase list failed: ${error.message}`);
    }
    return (data as SupabaseSubscriptionRow[]).map(mapSupabaseRow);
  }

  public async getById(id: number): Promise<Subscription | null> {
    await this.ensureInitialized();
    const { data, error } = await this.client
      .from('subscriptions')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Supabase getById failed: ${error.message}`);
    }
    return data ? mapSupabaseRow(data as SupabaseSubscriptionRow) : null;
  }

  public async create(input: SubscriptionCreateInput): Promise<Subscription> {
    await this.ensureInitialized();
    const { data, error } = await this.client
      .from('subscriptions')
      .insert(toDbInsertPayload(input))
      .select('*')
      .single();

    if (error) {
      throw new Error(`Supabase create failed: ${error.message}`);
    }
    return mapSupabaseRow(data as SupabaseSubscriptionRow);
  }

  public async update(id: number, input: SubscriptionUpdateInput): Promise<Subscription | null> {
    await this.ensureInitialized();
    const patchPayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (input.name !== undefined) patchPayload.name = input.name;
    if (input.vendor !== undefined) patchPayload.vendor = input.vendor;
    if (input.category !== undefined) patchPayload.category = input.category;
    if (input.billingCycle !== undefined) patchPayload.billing_cycle = input.billingCycle;
    if (input.cost !== undefined) patchPayload.cost = input.cost;
    if (input.currency !== undefined) patchPayload.currency = input.currency;
    if (input.seats !== undefined) patchPayload.seats = input.seats;
    if (input.renewalDate !== undefined) patchPayload.renewal_date = input.renewalDate;
    if (input.status !== undefined) patchPayload.status = input.status;
    if (input.autoRenew !== undefined) patchPayload.auto_renew = input.autoRenew;
    if (input.department !== undefined) patchPayload.department = input.department;
    if (input.ownerName !== undefined) patchPayload.owner_name = input.ownerName;
    if (input.notes !== undefined) patchPayload.notes = input.notes;

    const { data, error } = await this.client
      .from('subscriptions')
      .update(patchPayload)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) {
      throw new Error(`Supabase update failed: ${error.message}`);
    }
    return data ? mapSupabaseRow(data as SupabaseSubscriptionRow) : null;
  }

  public async delete(id: number): Promise<boolean> {
    await this.ensureInitialized();
    const { data, error } = await this.client
      .from('subscriptions')
      .delete()
      .eq('id', id)
      .select('id');

    if (error) {
      throw new Error(`Supabase delete failed: ${error.message}`);
    }
    return Array.isArray(data) && data.length > 0;
  }

  public async clearAll(): Promise<void> {
    await this.ensureInitialized();
    const { error } = await this.client.from('subscriptions').delete().neq('id', 0);
    if (error) {
      throw new Error(`Supabase clearAll failed: ${error.message}`);
    }
    const { error: metaErr } = await this.client
      .from('app_meta')
      .upsert(
        { key: 'initialized_seed', value: 'true', updated_at: new Date().toISOString() },
        { onConflict: 'key' }
      );
    if (metaErr) {
      throw new Error(`Supabase meta update failed: ${metaErr.message}`);
    }
  }

  public async resetSeed(): Promise<Subscription[]> {
    await this.clearAll();
    const seed = buildSyntheticSeedRecords().map(toDbInsertPayload);
    const { error } = await this.client.from('subscriptions').insert(seed);
    if (error) {
      throw new Error(`Supabase resetSeed failed: ${error.message}`);
    }
    return this.list();
  }

  public async isSeeded(): Promise<boolean> {
    await this.ensureInitialized();
    const { data, error } = await this.client
      .from('app_meta')
      .select('value')
      .eq('key', 'initialized_seed')
      .maybeSingle();
    if (error) {
      return false;
    }
    return data?.value === 'true';
  }
}
