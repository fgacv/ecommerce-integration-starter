import type {OrderStatus} from '../entities/order.js';
import {ValidationError} from '../errors/domain-errors.js';

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: ['refunded'],
  cancelled: [],
  refunded: [],
};

export function isValidOrderStatus(status: string): status is OrderStatus {
  return Object.keys(VALID_TRANSITIONS).includes(status);
}

export function assertValidTransition(from: OrderStatus, to: OrderStatus): void {
  const allowed = VALID_TRANSITIONS[from];
  if (!allowed.includes(to)) {
    throw new ValidationError(
      `Invalid order status transition: ${from} → ${to}. Allowed: ${allowed.join(', ') || 'none'}`,
      {from, to, allowed: allowed.join(', ')},
    );
  }
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}
