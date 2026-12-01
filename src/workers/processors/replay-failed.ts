import {Worker} from 'bullmq';
import {
  connection,
  syncProductsQueue,
  syncOrdersQueue,
  syncInventoryQueue,
  type ReplayJobData,
  type SyncJobData,
} from '../queues.js';
import type {SyncEventRepository} from '../../domain/ports/repositories.js';

export function createReplayFailedWorker(syncEvents: SyncEventRepository) {
  return new Worker<ReplayJobData>(
    'replay-failed',
    async () => {
      const failedEvents = await syncEvents.listFailed();

      let requeued = 0;
      for (const event of failedEvents) {
        const jobData: SyncJobData = {
          externalId: event.entityId,
          source: event.source,
          entityType: event.entityType as 'product' | 'order' | 'inventory',
        };

        if (event.entityType === 'product') {
          await syncProductsQueue.add('sync-product', jobData, {
            jobId: `replay-${event.id}`,
          });
        } else if (event.entityType === 'order') {
          await syncOrdersQueue.add('sync-order', jobData, {
            jobId: `replay-${event.id}`,
          });
        } else if (event.entityType === 'inventory') {
          await syncInventoryQueue.add('sync-inventory', jobData, {
            jobId: `replay-${event.id}`,
          });
        }
        requeued++;
      }

      return {requeued};
    },
    {connection},
  );
}
