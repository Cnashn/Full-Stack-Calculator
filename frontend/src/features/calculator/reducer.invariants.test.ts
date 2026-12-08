import { describe, expect, it } from 'vitest'
import { SERVER_ERROR_CODES, type CalculationOutcome } from '../../api/types'
import { keyAction } from '../../test/calculatorKeys'
import { MAX_INPUT_LENGTH, calculatorReducer, initialState, statusOf, type CalculatorState } from './reducer'

const KEYS = Array.from('0123456789.±⌫C+-×÷^=√%')
const BACKEND_OPERAND = /^-?\d+(\.\d+)?$/
const SEQUENCES = 1000
const STEPS = 60

function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(random: () => number, items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)]
  if (item === undefined) throw new Error('empty list')
  return item
}

function randomDecimal(random: () => number): string {
  const length = 1 + Math.floor(random() * (MAX_INPUT_LENGTH + 20))
  const digits = Array.from({ length }, () => pick(random, Array.from('0123456789'))).join('')
  const sign = random() < 0.3 ? '-' : ''
  const point = random() < 0.4 && length > 1 ? Math.max(1, Math.floor(random() * length)) : length
  const number = point < length ? `${digits.slice(0, point)}.${digits.slice(point)}` : digits
  return sign + number
}

function randomOutcome(random: () => number): CalculationOutcome {
  if (random() < 0.2) return { ok: false, code: pick(random, SERVER_ERROR_CODES) }
  return { ok: true, result: randomDecimal(random) }
}

function assertInvariants(state: CalculatorState, history: string[]) {
  const where = `after keys "${history.join('')}"`
  expect(state.display, where).not.toBe('')
  if (state.inFlight) {
    const { request } = state.inFlight
    const operands = 'b' in request ? [request.a, request.b] : [request.a]
    for (const operand of operands) {
      expect(operand, where).toMatch(BACKEND_OPERAND)
      expect(operand.length, where).toBeLessThanOrEqual(MAX_INPUT_LENGTH)
    }
  }
  if (state.pendingOperation) {
    expect(state.pendingOperation.left, where).toMatch(BACKEND_OPERAND)
    expect(state.pendingOperation.left.length, where).toBeLessThanOrEqual(MAX_INPUT_LENGTH)
  }
  const expected = state.inFlight ? 'pending' : state.errorCode ? 'error' : 'idle'
  expect(statusOf(state), where).toBe(expected)
}

describe('reducer invariants over random key sequences', () => {
  it(`hold for ${String(SEQUENCES)} seeded sequences`, () => {
    for (let seed = 1; seed <= SEQUENCES; seed++) {
      const random = seededRandom(seed)
      let state = initialState
      const history: string[] = []
      for (let step = 0; step < STEPS; step++) {
        const key = pick(random, KEYS)
        history.push(key)
        state = calculatorReducer(state, keyAction(key))
        assertInvariants(state, history)

        if (state.inFlight && random() < 0.8) {
          const outcome = randomOutcome(random)
          const id = random() < 0.1 ? state.inFlight.id - 1 : state.inFlight.id
          state = calculatorReducer(
            state,
            outcome.ok ? { type: 'resolved', id, result: outcome.result } : { type: 'rejected', id, code: outcome.code },
          )
          assertInvariants(state, history)
        }
      }
    }
  })
})
