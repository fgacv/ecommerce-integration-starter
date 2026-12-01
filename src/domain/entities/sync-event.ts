export type SyncEntityType = 'product' | 'order' | 'inventory';
export type SyncAction = 'create' | 'update' | 'delete';
export type SyncStatus = 'pending' | 'processing' | 'success' | 'failed';

export interface SyncEvent {
  readonly id: string;
  readonly entityType: SyncEntityType;
  readonly entityId: string;
  readonly action: SyncAction;
  readonly source: string;
  readonly status: SyncStatus;
  readonly error?: string;
  readonly payload?: Record<string, unknown>;
  readonly createdAt: Date;
}
