import type {SyncEvent, SyncStatus} from '../../domain/entities/sync-event.js';
import type {SyncEventRepository as ISyncEventRepository} from '../../domain/ports/repositories.js';
import {prisma} from '../../config/prisma.js';

export class PrismaSyncEventRepository implements ISyncEventRepository {
  async create(event: Omit<SyncEvent, 'id' | 'createdAt'>): Promise<SyncEvent> {
    const row = await prisma.syncEvent.create({
      data: {
        entityType: event.entityType,
        entityId: event.entityId,
        action: event.action,
        source: event.source,
        status: event.status,
        error: event.error,
        payload: (event.payload as object) ?? undefined,
      },
    });
    return mapSyncEvent(row);
  }

  async findById(id: string): Promise<SyncEvent | null> {
    const row = await prisma.syncEvent.findUnique({where: {id}});
    return row ? mapSyncEvent(row) : null;
  }

  async updateStatus(id: string, status: SyncStatus, error?: string): Promise<SyncEvent> {
    const row = await prisma.syncEvent.update({
      where: {id},
      data: {status, error: error ?? null},
    });
    return mapSyncEvent(row);
  }

  async listFailed(): Promise<SyncEvent[]> {
    const rows = await prisma.syncEvent.findMany({
      where: {status: 'failed'},
      orderBy: {createdAt: 'asc'},
    });
    return rows.map(mapSyncEvent);
  }

  async list(filter?: {
    entityType?: string;
    source?: string;
    status?: string;
  }): Promise<SyncEvent[]> {
    const rows = await prisma.syncEvent.findMany({
      where: {
        entityType: filter?.entityType,
        source: filter?.source,
        status: filter?.status,
      },
      orderBy: {createdAt: 'desc'},
    });
    return rows.map(mapSyncEvent);
  }
}

type SyncEventRow = Awaited<ReturnType<typeof prisma.syncEvent.findUniqueOrThrow>>;

function mapSyncEvent(row: SyncEventRow): SyncEvent {
  return {
    id: row.id,
    entityType: row.entityType as SyncEvent['entityType'],
    entityId: row.entityId,
    action: row.action as SyncEvent['action'],
    source: row.source,
    status: row.status as SyncStatus,
    error: row.error ?? undefined,
    payload: (row.payload as Record<string, unknown>) ?? undefined,
    createdAt: row.createdAt,
  };
}
