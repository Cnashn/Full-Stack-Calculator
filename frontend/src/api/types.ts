export const BINARY_OPERATIONS = ['add', 'subtract', 'multiply', 'divide', 'power'] as const
export const UNARY_OPERATIONS = ['sqrt', 'percent'] as const

export type BinaryOperation = (typeof BINARY_OPERATIONS)[number]
export type UnaryOperation = (typeof UNARY_OPERATIONS)[number]
export type Operation = BinaryOperation | UnaryOperation

export type CalculationRequest =
  | { operation: BinaryOperation; a: string; b: string }
  | { operation: UnaryOperation; a: string }

export const SERVER_ERROR_CODES = [
  'DIVISION_BY_ZERO',
  'NEGATIVE_SQRT',
  'EXPONENT_NOT_INTEGER',
  'EXPONENT_TOO_LARGE',
  'ZERO_TO_NEGATIVE_POWER',
  'RESULT_TOO_LONG',
  'INVALID_OPERAND',
  'OPERAND_TOO_LONG',
  'MISSING_OPERAND',
  'UNEXPECTED_OPERAND',
  'INVALID_JSON',
  'NOT_FOUND',
  'METHOD_NOT_ALLOWED',
  'UNSUPPORTED_MEDIA_TYPE',
  'BODY_TOO_LARGE',
  'INTERNAL_ERROR',
] as const

export const CLIENT_ERROR_CODES = [
  'NETWORK_ERROR',
  'TIMEOUT',
  'UNEXPECTED_RESPONSE',
  'RESULT_TOO_LONG_TO_CONTINUE',
] as const

export type ServerErrorCode = (typeof SERVER_ERROR_CODES)[number]
export type ClientErrorCode = (typeof CLIENT_ERROR_CODES)[number]
export type ErrorCode = ServerErrorCode | ClientErrorCode

export type CalculationOutcome = { ok: true; result: string } | { ok: false; code: ErrorCode }
