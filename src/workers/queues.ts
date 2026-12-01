import {Queue} from 'bullmq';
import {env} from '../config/env.js';

function getRedisConnection() {
  const url = new URL(env.REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port) || 6379,
    password: url.password || undefined,
    tls: url.protocol === 'rediss:' ? {} : undefined,
  };
}

export const connection = getRedisConnection();

const defaultJobOptions = {
  attempts: 3,
  backoff: {type: 'exponential' as const, delay: 1000},
};

export const syncProductsQueue = new Queue('sync-products', {
  connection,
  defaultJobOptions,
});
export const syncOrdersQueue = new Queue('sync-orders', {
  connection,
  defaultJobOptions,
});
export const syncInventoryQueue = new Queue('sync-inventory', {
  connection,
  defaultJobOptions,
});
export const replayFailedQueue = new Queue('replay-failed', {connection});

export type SyncJobData = {
  externalId: string;
  source: string;
  entityType: 'product' | 'order' | 'inventory';
};

export type ReplayJobData = {
  failedEventIds?: string[]; // empty = replay all failed
};
