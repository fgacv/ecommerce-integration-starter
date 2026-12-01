import type {Inventory} from '../../domain/entities/inventory.js';
import type {InventoryRepository as IInventoryRepository} from '../../domain/ports/repositories.js';
import {prisma} from '../../config/prisma.js';

export class PrismaInventoryRepository implements IInventoryRepository {
  async findByVariantId(variantId: string): Promise<Inventory | null> {
    const row = await prisma.inventory.findFirst({where: {variantId}});
    return row ? mapInventory(row) : null;
  }

  async findBySku(sku: string): Promise<Inventory[]> {
    const rows = await prisma.inventory.findMany({where: {sku}});
    return rows.map(mapInventory);
  }

  async upsert(inv: Omit<Inventory, 'id' | 'updatedAt'>): Promise<Inventory> {
    const row = await prisma.inventory.upsert({
      where: {variantId_warehouseId: {variantId: inv.variantId, warehouseId: inv.warehouseId}},
      create: {
        variantId: inv.variantId,
        sku: inv.sku,
        quantity: inv.quantity,
        warehouseId: inv.warehouseId,
      },
      update: {quantity: inv.quantity, sku: inv.sku},
    });
    return mapInventory(row);
  }

  async list(filter?: {warehouseId?: string}): Promise<Inventory[]> {
    const rows = await prisma.inventory.findMany({
      where: {warehouseId: filter?.warehouseId},
    });
    return rows.map(mapInventory);
  }
}

type InventoryRow = Awaited<ReturnType<typeof prisma.inventory.findUniqueOrThrow>>;

function mapInventory(row: InventoryRow): Inventory {
  return {
    id: row.id,
    variantId: row.variantId,
    sku: row.sku,
    quantity: row.quantity,
    warehouseId: row.warehouseId,
    updatedAt: row.updatedAt,
  };
}
