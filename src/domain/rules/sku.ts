import {ValidationError} from '../errors/domain-errors.js';

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9_-]{1,49}$/;

export function validateSku(sku: string): void {
  if (!SKU_PATTERN.test(sku)) {
    throw new ValidationError(
      `Invalid SKU format: "${sku}". Must be 2-50 chars, uppercase alphanumeric, hyphens and underscores allowed.`,
      {sku},
    );
  }
}

export function isValidSku(sku: string): boolean {
  return SKU_PATTERN.test(sku);
}

export function normalizeSku(sku: string): string {
  return sku.trim().toUpperCase().replace(/\s+/g, '_');
}
