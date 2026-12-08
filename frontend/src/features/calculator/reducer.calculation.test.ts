import { describe, expect, it } from 'vitest'
import { integerArithmeticServer, press } from '../../test/calculatorKeys'
import { calculatorReducer, initialState, statusOf, toOperand, type CalculatorState } from './reducer'

describe('binary operations, left to right', () => {
  it.each([
    { keys: '5+3=', display: '8' },
    { keys: '2+3×4=', display: '20' },
    { keys: '10-4÷2=', display: '3' },
    { keys: '2^10=', display: '1024' },
    { keys: '5+×3=', display: '15' },
    { keys: '2+3=×4=', display: '20' },
    { keys: '2+3=7', display: '7' },
    { keys: '1.+2=', display: '3' },
  ])('"$keys" shows $display', ({ keys, display }) => {
    expect(press(keys, { server: integerArithmeticServer }).display).toBe(display)
  })

  it('remembers the operator until the second number is typed', () => {
    expect(press('5+')).toMatchObject({
      display: '5',
      overwrite: true,
      pendingOperation: { operation: 'add', left: '5' },
      inFlight: null,
    })
  })

  it('sends the pending operation when = is pressed', () => {
    const state = press('5+3=')

    expect(state.inFlight).toEqual({ id: 1, request: { operation: 'add', a: '5', b: '3' }, nextOperation: null, keepsPending: false })
    expect(statusOf(state)).toBe('pending')
  })

  it('sends the pending operation and remembers the next one when chaining', () => {
    const state = press('2+3×')

    expect(state.inFlight).toEqual({ id: 1, request: { operation: 'add', a: '2', b: '3' }, nextOperation: 'multiply', keepsPending: false })
  })

  it('continues the chain with the result as the left operand', () => {
    expect(press('2+3×', { server: integerArithmeticServer })).toMatchObject({
      display: '5',
      overwrite: true,
      pendingOperation: { operation: 'multiply', left: '5' },
    })
  })

  it('normalizes a trailing decimal point before sending', () => {
    expect(press('1.+2.=').inFlight?.request).toEqual({ operation: 'add', a: '1', b: '2' })
  })

  it.each(['5=', '5+=', '2+3=='])('"%s" sends nothing extra', (keys) => {
    const state = press(keys, { server: integerArithmeticServer })

    expect(state.inFlight).toBeNull()
    expect(state.nextRequestId).toBe(keys === '2+3==' ? 2 : 1)
  })

  it('gives each request a new id', () => {
    const state = press('1+1=2+2=', { server: integerArithmeticServer })

    expect(state.nextRequestId).toBe(3)
  })
})

describe('while a request is in flight', () => {
  const waiting = press('5+3=')

  it.each(['9', '.', '±', '⌫', '+', '='])('ignores "%s"', (key) => {
    expect(press(key, { from: waiting })).toBe(waiting)
  })

  it('applies the matching response', () => {
    const state = calculatorReducer(waiting, { type: 'resolved', id: 1, result: '8' })

    expect(state).toMatchObject({ display: '8', overwrite: true, inFlight: null, pendingOperation: null })
    expect(statusOf(state)).toBe('idle')
  })

  it('drops a second response for the same id, e.g. a StrictMode double request', () => {
    const once = calculatorReducer(waiting, { type: 'resolved', id: 1, result: '8' })

    expect(calculatorReducer(once, { type: 'resolved', id: 1, result: '8' })).toBe(once)
    expect(calculatorReducer(once, { type: 'rejected', id: 1, code: 'TIMEOUT' })).toBe(once)
  })

  it('drops a response with a different id', () => {
    expect(calculatorReducer(waiting, { type: 'resolved', id: 99, result: '8' })).toBe(waiting)
    expect(calculatorReducer(waiting, { type: 'rejected', id: 99, code: 'TIMEOUT' })).toBe(waiting)
  })

  it('C cancels it and a late response is dropped', () => {
    const cleared = press('C', { from: waiting })
    const late = calculatorReducer(cleared, { type: 'resolved', id: 1, result: '8' })

    expect(cleared).toEqual({ ...initialState, nextRequestId: 2 })
    expect(late).toBe(cleared)
  })

  it('keeps ids unique across C, so an old response cannot match a new request', () => {
    const newRequest = press('C1+1=', { from: waiting })

    expect(newRequest.inFlight?.id).toBe(2)
    expect(calculatorReducer(newRequest, { type: 'resolved', id: 1, result: '8' })).toBe(newRequest)
  })
})

describe('after an error', () => {
  const failed = press('1÷0=', { server: integerArithmeticServer })

  it('shows the error state', () => {
    expect(failed).toMatchObject({ errorCode: 'DIVISION_BY_ZERO', display: '0', pendingOperation: null })
    expect(statusOf(failed)).toBe('error')
  })

  it.each(['+', '=', '±', '⌫'])('ignores "%s"', (key) => {
    expect(press(key, { from: failed })).toBe(failed)
  })

  it.each([
    { keys: '7', display: '7' },
    { keys: '.', display: '0.' },
  ])('"$keys" starts a fresh number and clears the error', ({ keys, display }) => {
    const state = press(keys, { from: failed })

    expect(state).toMatchObject({ display, errorCode: null })
    expect(statusOf(state)).toBe('idle')
  })

  it('C clears it', () => {
    expect(statusOf(press('C', { from: failed }))).toBe('idle')
  })

  it('can calculate again right away', () => {
    expect(press('4+4=', { from: failed, server: integerArithmeticServer }).display).toBe('8')
  })
})

describe('toOperand', () => {
  it.each([
    { display: '12', operand: '12' },
    { display: '-0.5', operand: '-0.5' },
    { display: '1.', operand: '1' },
    { display: '-0.', operand: '-0' },
    { display: '-0', operand: '-0' },
    { display: '-', operand: '0' },
    { display: '', operand: '0' },
  ])('turns "$display" into "$operand"', ({ display, operand }) => {
    expect(toOperand(display)).toBe(operand)
  })

  it('always produces what the backend accepts', () => {
    const backendPattern = /^-?\d+(\.\d+)?$/
    for (const display of ['0', '0.', '-0.', '-', '', '123.', '-9.5']) {
      expect(toOperand(display)).toMatch(backendPattern)
    }
  })
})

describe('statusOf', () => {
  it('is idle at the start', () => {
    const state: CalculatorState = initialState
    expect(statusOf(state)).toBe('idle')
  })
})
