export interface Inventory {
  readonly id: string;
  readonly variantId: string;
  readonly sku: string;
  readonly quantity: number;
  readonly warehouseId: string;
  readonly updatedAt: Date;
}
