import { describe, expect, it } from 'vitest'
import { CLIENT_ERROR_CODES, SERVER_ERROR_CODES, type ErrorCode } from '../../api/types'
import { ERROR_MESSAGES } from './errorMessages'

const userFixableCodes: ErrorCode[] = [
  'DIVISION_BY_ZERO',
  'NEGATIVE_SQRT',
  'EXPONENT_NOT_INTEGER',
  'EXPONENT_TOO_LARGE',
  'ZERO_TO_NEGATIVE_POWER',
  'RESULT_TOO_LONG',
  'INVALID_OPERAND',
  'OPERAND_TOO_LONG',
  'NETWORK_ERROR',
  'TIMEOUT',
  'RESULT_TOO_LONG_TO_CONTINUE',
]

describe('ERROR_MESSAGES', () => {
  it.each([...SERVER_ERROR_CODES, ...CLIENT_ERROR_CODES])('has a readable message for %s', (code) => {
    const message = ERROR_MESSAGES[code]

    expect(message.trim()).not.toBe('')
    expect(message).not.toContain(code)
    expect(message).not.toContain('_')
  })

  it.each(['UNSUPPORTED_MEDIA_TYPE', 'BODY_TOO_LARGE', 'INTERNAL_ERROR'] as const)(
    'covers %s, which is not in the shared contract',
    (code) => {
      expect(ERROR_MESSAGES[code]).toBe('Something went wrong. Try again')
    },
  )

  it('gives every error the user can act on its own message', () => {
    const messages = userFixableCodes.map((code) => ERROR_MESSAGES[code])

    expect(new Set(messages).size).toBe(userFixableCodes.length)
    expect(messages).not.toContain('Something went wrong. Try again')
  })

  it('has no messages for codes that do not exist', () => {
    const known: string[] = [...SERVER_ERROR_CODES, ...CLIENT_ERROR_CODES]

    expect(Object.keys(ERROR_MESSAGES).sort()).toEqual(known.sort())
  })
})
