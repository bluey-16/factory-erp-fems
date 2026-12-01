/**
 * Machine-readable error codes for the shared response envelope
 * `{ code, message, details?, traceId }` (BACKEND_IMPLEMENTATION_PLAN.md §2.1).
 * B0 defines the vocabulary; domain-specific codes are added by later phases.
 */
export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  DATABASE_UNAVAILABLE: 'DATABASE_UNAVAILABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

const STATUS_TO_CODE: Record<number, ErrorCode> = {
  400: ERROR_CODES.VALIDATION_ERROR,
  401: ERROR_CODES.UNAUTHORIZED,
  403: ERROR_CODES.FORBIDDEN,
  404: ERROR_CODES.NOT_FOUND,
  405: ERROR_CODES.NOT_FOUND,
  409: ERROR_CODES.CONFLICT,
  503: ERROR_CODES.SERVICE_UNAVAILABLE,
};

const STATUS_TO_MESSAGE: Record<number, string> = {
  400: 'Validation failed',
  401: 'Authentication required',
  403: 'Access denied',
  404: 'Resource not found',
  405: 'Method not allowed',
  409: 'Conflict',
  503: 'Service unavailable',
  500: 'Internal server error',
};

export function codeForStatus(status: number): ErrorCode | string {
  return STATUS_TO_CODE[status] ?? `HTTP_${status}`;
}

export function messageForStatus(status: number): string {
  return STATUS_TO_MESSAGE[status] ?? 'Request failed';
}
