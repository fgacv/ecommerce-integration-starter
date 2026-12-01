import type {Worker} from 'bullmq';
import type {Container} from '../config/container.js';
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

export function createScheduler(container: Container): WorkerScheduler {
  let workers: Worker[] = [];

  return {
    async start() {
      workers = [
        createSyncProductsWorker(container.syncEvents, container.products),
        createSyncOrdersWorker(container.syncEvents, container.orders),
        createSyncInventoryWorker(container.syncEvents, container.inventory),
        createReplayFailedWorker(container.syncEvents),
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
