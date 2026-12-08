import { describe, expect, it } from 'vitest'
import type { CalculationRequest } from '../../api/types'
import { integerArithmeticServer, press, type FakeServer } from '../../test/calculatorKeys'
import { MAX_INPUT_LENGTH, initialState, statusOf, type CalculatorState } from './reducer'

const unaryResults: Record<string, string> = {
  'sqrt 9': '3',
  'sqrt 5': '2.2',
  'percent 10': '0.1',
  'percent 50': '0.5',
}

const server: FakeServer = (request: CalculationRequest) => {
  if ('b' in request) return integerArithmeticServer(request)
  const result = unaryResults[`${request.operation} ${request.a}`]
  if (result === undefined) throw new Error(`no canned result for ${request.operation} ${request.a}`)
  return { ok: true, result }
}

const longResult = '1'.repeat(MAX_INPUT_LENGTH + 1)

describe('square root and percent', () => {
  it('sends a unary request for the displayed number', () => {
    expect(press('9√').inFlight).toEqual({ id: 1, request: { operation: 'sqrt', a: '9' }, nextOperation: null, keepsPending: true })
  })

  it.each([
    { keys: '9√', display: '3' },
    { keys: '50%', display: '0.5' },
    { keys: '50+10%=', display: '50.1' },
    { keys: '5+√=', display: '7.2' },
    { keys: '4+5=√', display: '3' },
    { keys: '50+10%3=', display: '53' },
  ])('"$keys" shows $display', ({ keys, display }) => {
    expect(press(keys, { server }).display).toBe(display)
  })

  it('keeps the pending operation and lets = use the converted number', () => {
    expect(press('50+10%', { server })).toMatchObject({
      display: '0.1',
      overwrite: true,
      awaitingOperand: false,
      pendingOperation: { operation: 'add', left: '50' },
    })
  })

  it('is ignored while another request is in flight', () => {
    const waiting = press('5+3=')
    expect(press('√', { from: waiting })).toBe(waiting)
  })

  it('is ignored in the error state', () => {
    const failed = press('1÷0=', { server })
    expect(press('%', { from: failed })).toBe(failed)
  })
})

describe('sign toggle right after an operator', () => {
  it('starts a fresh negative number instead of negating the left operand', () => {
    expect(press('5+±')).toMatchObject({
      display: '-0',
      awaitingOperand: false,
      pendingOperation: { operation: 'add', left: '5' },
    })
  })

  it('lets you type a negative right operand', () => {
    expect(press('5+±3=').inFlight?.request).toEqual({ operation: 'add', a: '5', b: '-3' })
    expect(press('5+±3=', { server }).display).toBe('2')
  })
})

describe('results longer than the input limit', () => {
  const showingLongResult: CalculatorState = { ...initialState, display: longResult, overwrite: true }

  it.each(['+', '√', '±'])('"%s" explains why the result cannot be used', (key) => {
    const state = press(key, { from: showingLongResult })

    expect(state).toMatchObject({ errorCode: 'RESULT_TOO_LONG_TO_CONTINUE', display: '0', inFlight: null })
    expect(statusOf(state)).toBe('error')
  })

  it.each([
    { keys: '⌫', display: longResult },
    { keys: '=', display: longResult },
    { keys: '7', display: '7' },
  ])('"$keys" is still safe on a long result', ({ keys, display }) => {
    const state = press(keys, { from: showingLongResult })

    expect(state.display).toBe(display)
    expect(state.errorCode).toBeNull()
  })

  it('= does not send a right operand that percent made too long', () => {
    const percentGrown = '0.' + '9'.repeat(MAX_INPUT_LENGTH - 1)
    const state = press('=', {
      from: { ...initialState, display: percentGrown, overwrite: true, pendingOperation: { operation: 'add', left: '1' } },
    })

    expect(state).toMatchObject({ errorCode: 'RESULT_TOO_LONG_TO_CONTINUE', inFlight: null })
  })

  it('stops a chain when the intermediate result is too long to reuse', () => {
    const longServer: FakeServer = () => ({ ok: true, result: longResult })

    const state = press('2^300×', { server: longServer })

    expect(state).toMatchObject({ errorCode: 'RESULT_TOO_LONG_TO_CONTINUE', pendingOperation: null })
  })

  it('still shows a long final result after =', () => {
    const longServer: FakeServer = () => ({ ok: true, result: longResult })

    expect(press('2^300=', { server: longServer })).toMatchObject({ display: longResult, errorCode: null })
  })
})
