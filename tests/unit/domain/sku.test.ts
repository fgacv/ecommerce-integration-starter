import {describe, expect, it} from 'vitest';
import {ValidationError} from '../../../src/domain/errors/domain-errors.js';
import {isValidSku, normalizeSku, validateSku} from '../../../src/domain/rules/sku.js';

describe('validateSku', () => {
  it('passes for valid uppercase alphanumeric SKU', () => {
    expect(() => validateSku('ABC123')).not.toThrow();
  });

  it('passes for SKU with hyphens and underscores', () => {
    expect(() => validateSku('AB-CD_EF')).not.toThrow();
  });

  it('passes for minimum length SKU (2 chars)', () => {
    expect(() => validateSku('A1')).not.toThrow();
  });

  it('passes for maximum length SKU (50 chars)', () => {
    expect(() => validateSku('A'.repeat(50))).not.toThrow();
  });

  it('throws ValidationError for lowercase SKU', () => {
    expect(() => validateSku('abc123')).toThrow(ValidationError);
  });

  it('throws ValidationError for single character SKU (too short)', () => {
    expect(() => validateSku('A')).toThrow(ValidationError);
  });

  it('throws ValidationError for SKU exceeding 50 chars', () => {
    expect(() => validateSku('A'.repeat(51))).toThrow(ValidationError);
  });

  it('throws ValidationError for SKU with special chars', () => {
    expect(() => validateSku('AB@CD')).toThrow(ValidationError);
  });

  it('throws ValidationError for SKU with spaces', () => {
    expect(() => validateSku('AB CD')).toThrow(ValidationError);
  });

  it('throws ValidationError for empty string', () => {
    expect(() => validateSku('')).toThrow(ValidationError);
  });

  it('error message includes the invalid SKU', () => {
    try {
      validateSku('invalid sku');
      expect.fail('Should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect((e as ValidationError).message).toContain('invalid sku');
    }
  });
});

describe('isValidSku', () => {
  it('returns true for valid SKU', () => {
    expect(isValidSku('VALID01')).toBe(true);
  });

  it('returns false for lowercase SKU', () => {
    expect(isValidSku('invalid')).toBe(false);
  });

  it('returns false for single char', () => {
    expect(isValidSku('A')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(isValidSku('')).toBe(false);
  });

  it('returns true for SKU with hyphens', () => {
    expect(isValidSku('AB-CD')).toBe(true);
  });
});

describe('normalizeSku', () => {
  it('trims whitespace', () => {
    expect(normalizeSku('  ABC  ')).toBe('ABC');
  });

  it('uppercases the SKU', () => {
    expect(normalizeSku('abc123')).toBe('ABC123');
  });

  it('replaces internal spaces with underscores', () => {
    expect(normalizeSku('AB CD EF')).toBe('AB_CD_EF');
  });

  it('replaces multiple spaces with single underscore', () => {
    expect(normalizeSku('AB  CD')).toBe('AB_CD');
  });

  it('handles mixed input', () => {
    expect(normalizeSku('  ab cd  ')).toBe('AB_CD');
  });
});
