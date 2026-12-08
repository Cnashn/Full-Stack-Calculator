import type { CalculationOutcome, CalculationRequest } from '../api/types'
import {
  calculatorReducer,
  initialState,
  type CalculatorAction,
  type CalculatorState,
  type Digit,
} from '../features/calculator/reducer'

const keyActions: Record<string, CalculatorAction> = {
  '.': { type: 'decimal' },
  '±': { type: 'toggleSign' },
  '⌫': { type: 'backspace' },
  C: { type: 'clear' },
  '+': { type: 'operator', operation: 'add' },
  '-': { type: 'operator', operation: 'subtract' },
  '×': { type: 'operator', operation: 'multiply' },
  '÷': { type: 'operator', operation: 'divide' },
  '^': { type: 'operator', operation: 'power' },
  '=': { type: 'equals' },
  '√': { type: 'unary', operation: 'sqrt' },
  '%': { type: 'unary', operation: 'percent' },
}

export function keyAction(key: string): CalculatorAction {
  if (/^\d$/.test(key)) return { type: 'digit', digit: key as Digit }
  const action = keyActions[key]
  if (!action) throw new Error(`unknown test key ${key}`)
  return action
}

export type FakeServer = (request: CalculationRequest) => CalculationOutcome

export const integerArithmeticServer: FakeServer = (request) => {
  if (!('b' in request)) throw new Error(`integerArithmeticServer does not implement ${request.operation}`)
  const a = Number(request.a)
  const b = Number(request.b)
  if (request.operation === 'divide' && b === 0) return { ok: false, code: 'DIVISION_BY_ZERO' }
  const results = {
    add: a + b,
    subtract: a - b,
    multiply: a * b,
    divide: a / b,
    power: a ** b,
  }
  return { ok: true, result: String(results[request.operation]) }
}

export function press(
  keys: string,
  { from = initialState, server }: { from?: CalculatorState; server?: FakeServer } = {},
): CalculatorState {
  return Array.from(keys).reduce((state, key) => {
    const next = calculatorReducer(state, keyAction(key))
    return server ? answer(next, server) : next
  }, from)
}

export function answer(state: CalculatorState, server: FakeServer): CalculatorState {
  if (!state.inFlight) return state
  const { id, request } = state.inFlight
  const outcome = server(request)
  return calculatorReducer(
    state,
    outcome.ok ? { type: 'resolved', id, result: outcome.result } : { type: 'rejected', id, code: outcome.code },
  )
}
