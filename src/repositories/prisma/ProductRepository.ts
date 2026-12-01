import type {Product, ProductVariant} from '../../domain/entities/product.js';
import type {ProductRepository as IProductRepository} from '../../domain/ports/repositories.js';
import {prisma} from '../../config/prisma.js';

export class PrismaProductRepository implements IProductRepository {
  async findById(id: string): Promise<Product | null> {
    const row = await prisma.product.findUnique({
      where: {id},
      include: {variants: true},
    });
    return row ? mapProduct(row) : null;
  }

  async findByExternalId(externalId: string, source: string): Promise<Product | null> {
    const row = await prisma.product.findUnique({
      where: {externalId_source: {externalId, source}},
      include: {variants: true},
    });
    return row ? mapProduct(row) : null;
  }

  async findBySku(sku: string): Promise<Product | null> {
    const row = await prisma.product.findUnique({
      where: {sku},
      include: {variants: true},
    });
    return row ? mapProduct(row) : null;
  }

  async upsert(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<Product> {
    const row = await prisma.product.upsert({
      where:
        product.externalId && product.source
          ? {externalId_source: {externalId: product.externalId, source: product.source}}
          : {sku: product.sku},
      create: {
        externalId: product.externalId,
        source: product.source,
        sku: product.sku,
        title: product.title,
        description: product.description,
        status: product.status,
        tags: product.tags ?? [],
        variants: {
          create: product.variants.map((v) => ({
            sku: v.sku,
            title: v.title,
            price: v.price,
            compareAtPrice: v.compareAtPrice,
            weight: v.weight,
            inventoryQuantity: v.inventoryQuantity,
            externalId: v.externalId,
          })),
        },
      },
      update: {
        title: product.title,
        description: product.description,
        status: product.status,
        tags: product.tags ?? [],
      },
      include: {variants: true},
    });
    return mapProduct(row);
  }

  async list(filter?: {source?: string; status?: string}): Promise<Product[]> {
    const rows = await prisma.product.findMany({
      where: {
        source: filter?.source,
        status: filter?.status,
      },
      include: {variants: true},
      orderBy: {createdAt: 'desc'},
    });
    return rows.map(mapProduct);
  }
}

type ProductRow = Awaited<ReturnType<typeof prisma.product.findUniqueOrThrow>>;
type VariantRow = Awaited<ReturnType<typeof prisma.productVariant.findUniqueOrThrow>>;

function mapVariant(row: VariantRow): ProductVariant {
  return {
    id: row.id,
    sku: row.sku,
    title: row.title,
    price: row.price,
    compareAtPrice: row.compareAtPrice ?? undefined,
    weight: row.weight ?? undefined,
    inventoryQuantity: row.inventoryQuantity,
    externalId: row.externalId ?? undefined,
  };
}

function mapProduct(row: ProductRow & {variants: VariantRow[]}): Product {
  return {
    id: row.id,
    externalId: row.externalId ?? undefined,
    source: row.source ?? undefined,
    sku: row.sku,
    title: row.title,
    description: row.description ?? undefined,
    status: row.status as Product['status'],
    variants: row.variants.map(mapVariant),
    tags: row.tags,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
