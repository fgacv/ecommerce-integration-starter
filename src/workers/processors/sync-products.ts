import {Worker} from 'bullmq';
import type {Job} from 'bullmq';
import {connection, type SyncJobData} from '../queues.js';
import type {SyncEventRepository, ProductRepository} from '../../domain/ports/repositories.js';
import {MockErpAdapter} from '../../adapters/mock-erp/index.js';
import {MockEcommerceAdapter} from '../../adapters/mock-ecommerce/index.js';
import {syncProducts} from '../../workflows/index.js';

export function createSyncProductsWorker(
  syncEvents: SyncEventRepository,
  products: ProductRepository,
) {
  const erp = new MockErpAdapter();
  const ecommerce = new MockEcommerceAdapter();

  return new Worker<SyncJobData>(
    'sync-products',
    async (job: Job<SyncJobData>) => {
      const event = await syncEvents.create({
        entityType: 'product',
        entityId: job.data.externalId,
        source: job.data.source,
        action: 'update',
        status: 'processing',
      });

      try {
        await syncProducts(
          {source: job.data.source, externalId: job.data.externalId},
          {erp, ecommerce, products},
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
