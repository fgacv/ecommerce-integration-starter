import {Worker} from 'bullmq';
import type {Job} from 'bullmq';
import {connection, type SyncJobData} from '../queues.js';
import type {SyncEventRepository, OrderRepository} from '../../domain/ports/repositories.js';
import {MockErpAdapter} from '../../adapters/mock-erp/index.js';
import {MockEcommerceAdapter} from '../../adapters/mock-ecommerce/index.js';
import {syncOrders} from '../../workflows/index.js';

export function createSyncOrdersWorker(
  syncEvents: SyncEventRepository,
  orders: OrderRepository,
) {
  const erp = new MockErpAdapter();
  const ecommerce = new MockEcommerceAdapter();

  return new Worker<SyncJobData>(
    'sync-orders',
    async (job: Job<SyncJobData>) => {
      const event = await syncEvents.create({
        entityType: 'order',
        entityId: job.data.externalId,
        source: job.data.source,
        action: 'update',
        status: 'processing',
      });

      try {
        await syncOrders(
          {source: job.data.source, externalId: job.data.externalId},
          {erp, ecommerce, orders},
        );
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
