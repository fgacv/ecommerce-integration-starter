import type {WebhookEvent} from '../../domain/entities/webhook-event.js';
import type {WebhookEventRepository as IWebhookEventRepository} from '../../domain/ports/repositories.js';
import {prisma} from '../../config/prisma.js';

export class PrismaWebhookEventRepository implements IWebhookEventRepository {
  async findByExternalId(externalId: string, source: string): Promise<WebhookEvent | null> {
    const row = await prisma.webhookEvent.findUnique({
      where: {externalId_source: {externalId, source}},
    });
    return row ? mapWebhookEvent(row) : null;
  }

  async create(event: Omit<WebhookEvent, 'id' | 'createdAt'>): Promise<WebhookEvent> {
    const row = await prisma.webhookEvent.create({
      data: {
        source: event.source,
        topic: event.topic,
        externalId: event.externalId,
        payload: event.payload as object,
        status: event.status,
        processedAt: event.processedAt,
      },
    });
    return mapWebhookEvent(row);
  }

  async updateStatus(id: string, status: string, processedAt?: Date): Promise<WebhookEvent> {
    const row = await prisma.webhookEvent.update({
      where: {id},
      data: {status, processedAt: processedAt ?? null},
    });
    return mapWebhookEvent(row);
  }
}

type WebhookEventRow = Awaited<ReturnType<typeof prisma.webhookEvent.findUniqueOrThrow>>;

function mapWebhookEvent(row: WebhookEventRow): WebhookEvent {
  return {
    id: row.id,
    source: row.source,
    topic: row.topic,
    externalId: row.externalId,
    payload: row.payload as Record<string, unknown>,
    status: row.status as WebhookEvent['status'],
    processedAt: row.processedAt ?? undefined,
    createdAt: row.createdAt,
  };
}
