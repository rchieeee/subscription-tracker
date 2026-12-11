import path from 'node:path';
import { JsonFileSubscriptionRepository } from './json-file';
import { SqliteSubscriptionRepository } from './sqlite';
import { SupabaseSubscriptionRepository } from './supabase';
import type { SubscriptionRepository } from './types';

declare global {
  // eslint-disable-next-line no-var
  var __subledgerRepo: SubscriptionRepository | undefined;
}

function createRepository(): SubscriptionRepository {
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const forceLocalSqlite = process.env.FORCE_LOCAL_SQLITE === 'true';

  if (supabaseUrl && supabaseServiceKey && !forceLocalSqlite) {
    return new SupabaseSubscriptionRepository(supabaseUrl, supabaseServiceKey);
  }

  const sqlitePath =
    process.env.SQLITE_DB_PATH?.trim() || path.join(process.cwd(), 'data', 'subscriptions.db');

  try {
    return new SqliteSubscriptionRepository(sqlitePath);
  } catch {
    const jsonPath = path.join(process.cwd(), 'data', 'subscriptions.json');
    return new JsonFileSubscriptionRepository(jsonPath);
  }
}

export function getRepository(): SubscriptionRepository {
  if (!globalThis.__subledgerRepo) {
    globalThis.__subledgerRepo = createRepository();
  }
  return globalThis.__subledgerRepo;
}

export function resetRepositoryCache(): void {
  if (globalThis.__subledgerRepo?.close) {
    try {
      globalThis.__subledgerRepo.close();
    } catch {
      // Ignore close errors during test teardown
    }
  }
  globalThis.__subledgerRepo = undefined;
}
