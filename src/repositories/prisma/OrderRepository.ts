import type {Order, Customer, OrderLineItem, OrderStatus} from '../../domain/entities/order.js';
import type {OrderRepository as IOrderRepository} from '../../domain/ports/repositories.js';
import {prisma} from '../../config/prisma.js';

export class PrismaOrderRepository implements IOrderRepository {
  async findById(id: string): Promise<Order | null> {
    const row = await prisma.order.findUnique({where: {id}});
    return row ? mapOrder(row) : null;
  }

  async findByExternalId(externalId: string, source: string): Promise<Order | null> {
    const row = await prisma.order.findUnique({
      where: {externalId_source: {externalId, source}},
    });
    return row ? mapOrder(row) : null;
  }

  async upsert(order: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order> {
    const row = await prisma.order.upsert({
      where: {externalId_source: {externalId: order.externalId, source: order.source}},
      create: {
        externalId: order.externalId,
        source: order.source,
        status: order.status,
        customer: order.customer as object,
        lineItems: order.lineItems as unknown as object,
        totalPrice: order.totalPrice,
        currency: order.currency,
        notes: order.notes,
      },
      update: {
        status: order.status,
        customer: order.customer as object,
        lineItems: order.lineItems as unknown as object,
        totalPrice: order.totalPrice,
        notes: order.notes,
      },
    });
    return mapOrder(row);
  }

  async list(filter?: {source?: string; status?: string}): Promise<Order[]> {
    const rows = await prisma.order.findMany({
      where: {source: filter?.source, status: filter?.status},
      orderBy: {createdAt: 'desc'},
    });
    return rows.map(mapOrder);
  }
}

type OrderRow = Awaited<ReturnType<typeof prisma.order.findUniqueOrThrow>>;

function mapOrder(row: OrderRow): Order {
  return {
    id: row.id,
    externalId: row.externalId,
    source: row.source,
    status: row.status as OrderStatus,
    customer: row.customer as unknown as Customer,
    lineItems: row.lineItems as unknown as OrderLineItem[],
    totalPrice: row.totalPrice,
    currency: row.currency,
    notes: row.notes ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
