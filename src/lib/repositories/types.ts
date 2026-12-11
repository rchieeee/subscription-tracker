import type {
  StorageEngine,
  Subscription,
  SubscriptionCreateInput,
  SubscriptionUpdateInput,
} from '../types';

export interface SubscriptionRepository {
  readonly engine: StorageEngine;
  ensureInitialized(): Promise<void>;
  list(): Promise<Subscription[]>;
  getById(id: number): Promise<Subscription | null>;
  create(input: SubscriptionCreateInput): Promise<Subscription>;
  update(id: number, input: SubscriptionUpdateInput): Promise<Subscription | null>;
  delete(id: number): Promise<boolean>;
  clearAll(): Promise<void>;
  resetSeed(): Promise<Subscription[]>;
  isSeeded(): Promise<boolean>;
  close?(): void;
}
