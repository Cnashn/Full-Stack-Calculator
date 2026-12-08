import type { ErrorCode } from '../../api/types'

const SOMETHING_WENT_WRONG = 'Something went wrong. Try again'

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  DIVISION_BY_ZERO: "Can't divide by zero",
  NEGATIVE_SQRT: "Can't take the square root of a negative number",
  EXPONENT_NOT_INTEGER: 'Exponent must be a whole number',
  EXPONENT_TOO_LARGE: 'Exponent is too large',
  ZERO_TO_NEGATIVE_POWER: "Can't raise 0 to a negative power",
  RESULT_TOO_LONG: 'Result is too long to show',
  INVALID_OPERAND: 'Invalid number',
  OPERAND_TOO_LONG: 'Number is too long',

  NETWORK_ERROR: "Can't reach the server. Check your connection",
  TIMEOUT: 'The server took too long. Try again',
  RESULT_TOO_LONG_TO_CONTINUE: 'Result is too long to keep calculating',

  MISSING_OPERAND: SOMETHING_WENT_WRONG,
  UNEXPECTED_OPERAND: SOMETHING_WENT_WRONG,
  INVALID_JSON: SOMETHING_WENT_WRONG,
  NOT_FOUND: SOMETHING_WENT_WRONG,
  METHOD_NOT_ALLOWED: SOMETHING_WENT_WRONG,
  UNSUPPORTED_MEDIA_TYPE: SOMETHING_WENT_WRONG,
  BODY_TOO_LARGE: SOMETHING_WENT_WRONG,
  INTERNAL_ERROR: SOMETHING_WENT_WRONG,
  UNEXPECTED_RESPONSE: SOMETHING_WENT_WRONG,
}
