export type ErrorCode =
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION_ERROR'
  | 'ADAPTER_ERROR'
  | 'UNAUTHORIZED'
  | 'RATE_LIMIT';

export class DomainError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly context?: Record<string, unknown>,
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class NotFoundError extends DomainError {
  constructor(resource: string, id: string) {
    super('NOT_FOUND', `${resource} not found: ${id}`, {resource, id});
  }
}

export class ConflictError extends DomainError {
  constructor(resource: string, reason: string) {
    super('CONFLICT', `${resource} conflict: ${reason}`, {resource, reason});
  }
}

export class ValidationError extends DomainError {
  constructor(message: string, fields?: Record<string, string>) {
    super('VALIDATION_ERROR', message, {fields});
  }
}

export class AdapterError extends DomainError {
  constructor(
    adapter: string,
    message: string,
    public readonly statusCode?: number,
  ) {
    super('ADAPTER_ERROR', `[${adapter}] ${message}`, {adapter, statusCode});
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = 'Unauthorized') {
    super('UNAUTHORIZED', message);
  }
}

export class RateLimitError extends DomainError {
  constructor(adapter: string, retryAfterMs?: number) {
    super('RATE_LIMIT', `Rate limit exceeded for ${adapter}`, {adapter, retryAfterMs});
  }
}
