import {Worker} from 'bullmq';
import type {Job} from 'bullmq';
import {connection, type SyncJobData} from '../queues.js';
import type {SyncEventRepository} from '../../domain/ports/repositories.js';

export function createSyncInventoryWorker(syncEvents: SyncEventRepository) {
  return new Worker<SyncJobData>(
    'sync-inventory',
    async (job: Job<SyncJobData>) => {
      const event = await syncEvents.create({
        entityType: 'inventory',
        entityId: job.data.externalId,
        source: job.data.source,
        action: 'update',
        status: 'processing',
      });

      try {
        // Actual sync logic lives in TASK-10 workflows; this processor is a placeholder
        // that marks success. TASK-10 will replace the body with real sync calls.
        await syncEvents.updateStatus(event.id, 'success');
      } catch (err) {
        await syncEvents.updateStatus(
          event.id,
          'failed',
          err instanceof Error ? err.message : String(err),
        );
        throw err; // re-throw so BullMQ can retry
      }
    },
    {
      connection,
      concurrency: 5,
    },
  );
}
