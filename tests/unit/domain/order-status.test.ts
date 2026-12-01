import {describe, expect, it} from 'vitest';
import {ValidationError} from '../../../src/domain/errors/domain-errors.js';
import {
  assertValidTransition,
  canTransition,
  isValidOrderStatus,
} from '../../../src/domain/rules/order-status.js';

describe('isValidOrderStatus', () => {
  it('returns true for all valid statuses', () => {
    const valid = [
      'pending',
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'cancelled',
      'refunded',
    ];
    for (const s of valid) {
      expect(isValidOrderStatus(s)).toBe(true);
    }
  });

  it('returns false for unknown status', () => {
    expect(isValidOrderStatus('unknown')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(isValidOrderStatus('')).toBe(false);
  });
});

describe('assertValidTransition', () => {
  it('allows pending → confirmed', () => {
    expect(() => assertValidTransition('pending', 'confirmed')).not.toThrow();
  });

  it('allows pending → cancelled', () => {
    expect(() => assertValidTransition('pending', 'cancelled')).not.toThrow();
  });

  it('allows confirmed → processing', () => {
    expect(() => assertValidTransition('confirmed', 'processing')).not.toThrow();
  });

  it('allows confirmed → cancelled', () => {
    expect(() => assertValidTransition('confirmed', 'cancelled')).not.toThrow();
  });

  it('allows processing → shipped', () => {
    expect(() => assertValidTransition('processing', 'shipped')).not.toThrow();
  });

  it('allows processing → cancelled', () => {
    expect(() => assertValidTransition('processing', 'cancelled')).not.toThrow();
  });

  it('allows shipped → delivered', () => {
    expect(() => assertValidTransition('shipped', 'delivered')).not.toThrow();
  });

  it('allows delivered → refunded', () => {
    expect(() => assertValidTransition('delivered', 'refunded')).not.toThrow();
  });

  it('throws ValidationError for pending → shipped (skipping steps)', () => {
    expect(() => assertValidTransition('pending', 'shipped')).toThrow(ValidationError);
  });

  it('throws ValidationError for delivered → cancelled (terminal)', () => {
    expect(() => assertValidTransition('delivered', 'cancelled')).toThrow(ValidationError);
  });

  it('throws ValidationError for cancelled → confirmed (terminal)', () => {
    expect(() => assertValidTransition('cancelled', 'confirmed')).toThrow(ValidationError);
  });

  it('throws ValidationError for refunded → pending (terminal)', () => {
    expect(() => assertValidTransition('refunded', 'pending')).toThrow(ValidationError);
  });

  it('error message mentions from and to states', () => {
    try {
      assertValidTransition('pending', 'refunded');
      expect.fail('Should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect((e as ValidationError).message).toContain('pending');
      expect((e as ValidationError).message).toContain('refunded');
    }
  });

  it('error message says "none" for terminal states with no allowed transitions', () => {
    try {
      assertValidTransition('cancelled', 'pending');
      expect.fail('Should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect((e as ValidationError).message).toContain('none');
    }
  });
});

describe('canTransition', () => {
  it('returns true for valid transition', () => {
    expect(canTransition('pending', 'confirmed')).toBe(true);
  });

  it('returns false for invalid transition', () => {
    expect(canTransition('pending', 'refunded')).toBe(false);
  });

  it('returns false for cancelled → anything', () => {
    const statuses = [
      'pending',
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'cancelled',
      'refunded',
    ] as const;
    for (const s of statuses) {
      expect(canTransition('cancelled', s)).toBe(false);
    }
  });

  it('returns false for refunded → anything', () => {
    const statuses = [
      'pending',
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'cancelled',
      'refunded',
    ] as const;
    for (const s of statuses) {
      expect(canTransition('refunded', s)).toBe(false);
    }
  });
});
