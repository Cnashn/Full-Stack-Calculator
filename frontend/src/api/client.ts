import {
  SERVER_ERROR_CODES,
  type CalculationOutcome,
  type CalculationRequest,
  type ServerErrorCode,
} from './types'

export const REQUEST_TIMEOUT_MS = 5000

export async function calculate(
  request: CalculationRequest,
  { timeoutMs = REQUEST_TIMEOUT_MS } = {},
): Promise<CalculationOutcome> {
  const { operation, ...operands } = request
  let response: Response
  try {
    response = await fetch(`/api/v1/${operation}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(operands),
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (error) {
    return { ok: false, code: isTimeout(error) ? 'TIMEOUT' : 'NETWORK_ERROR' }
  }
  return parseResponse(response)
}

async function parseResponse(response: Response): Promise<CalculationOutcome> {
  let body: unknown
  try {
    body = await response.json()
  } catch (error) {
    return { ok: false, code: isTimeout(error) ? 'TIMEOUT' : 'UNEXPECTED_RESPONSE' }
  }
  if (response.ok && isResultBody(body)) {
    return { ok: true, result: body.result }
  }
  const code = serverErrorCode(body)
  if (!response.ok && code) {
    return { ok: false, code }
  }
  return { ok: false, code: 'UNEXPECTED_RESPONSE' }
}

function isTimeout(error: unknown): boolean {
  return isRecord(error) && error.name === 'TimeoutError'
}

function isResultBody(body: unknown): body is { result: string } {
  return isRecord(body) && typeof body.result === 'string'
}

function serverErrorCode(body: unknown): ServerErrorCode | undefined {
  if (!isRecord(body) || !isRecord(body.error)) {
    return undefined
  }
  const { code } = body.error
  return SERVER_ERROR_CODES.find((known) => known === code)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
