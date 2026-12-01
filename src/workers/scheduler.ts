import type {Worker} from 'bullmq';
import type {SyncEventRepository} from '../domain/ports/repositories.js';
import {
  createSyncProductsWorker,
  createSyncOrdersWorker,
  createSyncInventoryWorker,
  createReplayFailedWorker,
} from './processors/index.js';

export interface WorkerScheduler {
  start(): Promise<void>;
  stop(): Promise<void>;
}

export function createScheduler(syncEvents: SyncEventRepository): WorkerScheduler {
  let workers: Worker[] = [];

  return {
    async start() {
      workers = [
        createSyncProductsWorker(syncEvents),
        createSyncOrdersWorker(syncEvents),
        createSyncInventoryWorker(syncEvents),
        createReplayFailedWorker(syncEvents),
      ];

      // Graceful shutdown on SIGTERM
      const shutdown = async () => {
        await Promise.all(workers.map((w) => w.close()));
        process.exit(0);
      };
      process.once('SIGTERM', shutdown);
      process.once('SIGINT', shutdown);
    },

    async stop() {
      await Promise.all(workers.map((w) => w.close()));
      workers = [];
    },
  };
}
