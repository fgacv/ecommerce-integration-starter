import {describe, expect, it} from 'vitest';
import {
  AdapterError,
  ConflictError,
  DomainError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from '../../../src/domain/errors/domain-errors.js';

describe('DomainError', () => {
  it('has the correct name', () => {
    const err = new DomainError('NOT_FOUND', 'test');
    expect(err.name).toBe('DomainError');
  });

  it('stores code and message', () => {
    const err = new DomainError('VALIDATION_ERROR', 'invalid input');
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.message).toBe('invalid input');
  });

  it('stores optional context', () => {
    const ctx = {field: 'email'};
    const err = new DomainError('VALIDATION_ERROR', 'bad', ctx);
    expect(err.context).toEqual(ctx);
  });

  it('is an instance of Error', () => {
    const err = new DomainError('NOT_FOUND', 'test');
    expect(err).toBeInstanceOf(Error);
  });
});

describe('NotFoundError', () => {
  it('has code NOT_FOUND', () => {
    const err = new NotFoundError('Product', 'prod-1');
    expect(err.code).toBe('NOT_FOUND');
  });

  it('message includes resource and id', () => {
    const err = new NotFoundError('Order', 'ord-42');
    expect(err.message).toContain('Order');
    expect(err.message).toContain('ord-42');
  });

  it('name is NotFoundError', () => {
    const err = new NotFoundError('x', 'y');
    expect(err.name).toBe('NotFoundError');
  });

  it('is instanceof DomainError', () => {
    expect(new NotFoundError('x', 'y')).toBeInstanceOf(DomainError);
  });
});

describe('ConflictError', () => {
  it('has code CONFLICT', () => {
    const err = new ConflictError('Product', 'duplicate sku');
    expect(err.code).toBe('CONFLICT');
  });

  it('message includes resource and reason', () => {
    const err = new ConflictError('Order', 'already exists');
    expect(err.message).toContain('Order');
    expect(err.message).toContain('already exists');
  });

  it('name is ConflictError', () => {
    expect(new ConflictError('x', 'y').name).toBe('ConflictError');
  });

  it('is instanceof DomainError', () => {
    expect(new ConflictError('x', 'y')).toBeInstanceOf(DomainError);
  });
});

describe('ValidationError', () => {
  it('has code VALIDATION_ERROR', () => {
    const err = new ValidationError('bad input');
    expect(err.code).toBe('VALIDATION_ERROR');
  });

  it('stores optional fields in context', () => {
    const fields = {email: 'invalid format'};
    const err = new ValidationError('bad input', fields);
    expect(err.context?.fields).toEqual(fields);
  });

  it('name is ValidationError', () => {
    expect(new ValidationError('x').name).toBe('ValidationError');
  });

  it('is instanceof DomainError', () => {
    expect(new ValidationError('x')).toBeInstanceOf(DomainError);
  });
});

describe('AdapterError', () => {
  it('has code ADAPTER_ERROR', () => {
    const err = new AdapterError('shopify', 'timeout');
    expect(err.code).toBe('ADAPTER_ERROR');
  });

  it('message includes adapter name', () => {
    const err = new AdapterError('woocommerce', 'connection refused');
    expect(err.message).toContain('woocommerce');
    expect(err.message).toContain('connection refused');
  });

  it('stores optional statusCode', () => {
    const err = new AdapterError('shopify', 'not found', 404);
    expect(err.statusCode).toBe(404);
  });

  it('name is AdapterError', () => {
    expect(new AdapterError('x', 'y').name).toBe('AdapterError');
  });

  it('is instanceof DomainError', () => {
    expect(new AdapterError('x', 'y')).toBeInstanceOf(DomainError);
  });
});

describe('UnauthorizedError', () => {
  it('has code UNAUTHORIZED', () => {
    const err = new UnauthorizedError();
    expect(err.code).toBe('UNAUTHORIZED');
  });

  it('uses default message when none provided', () => {
    const err = new UnauthorizedError();
    expect(err.message).toBe('Unauthorized');
  });

  it('uses custom message when provided', () => {
    const err = new UnauthorizedError('token expired');
    expect(err.message).toBe('token expired');
  });

  it('name is UnauthorizedError', () => {
    expect(new UnauthorizedError().name).toBe('UnauthorizedError');
  });

  it('is instanceof DomainError', () => {
    expect(new UnauthorizedError()).toBeInstanceOf(DomainError);
  });
});

describe('RateLimitError', () => {
  it('has code RATE_LIMIT', () => {
    const err = new RateLimitError('shopify');
    expect(err.code).toBe('RATE_LIMIT');
  });

  it('message includes adapter name', () => {
    const err = new RateLimitError('shopify');
    expect(err.message).toContain('shopify');
  });

  it('stores optional retryAfterMs in context', () => {
    const err = new RateLimitError('shopify', 5000);
    expect(err.context?.retryAfterMs).toBe(5000);
  });

  it('name is RateLimitError', () => {
    expect(new RateLimitError('x').name).toBe('RateLimitError');
  });

  it('is instanceof DomainError', () => {
    expect(new RateLimitError('x')).toBeInstanceOf(DomainError);
  });
});
