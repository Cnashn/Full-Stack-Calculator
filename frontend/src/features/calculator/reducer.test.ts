import { describe, expect, it } from 'vitest'
import { press } from '../../test/calculatorKeys'
import { MAX_INPUT_LENGTH, calculatorReducer, initialState, type CalculatorState } from './reducer'

describe('calculatorReducer input', () => {
  it.each([
    { keys: '', display: '0' },
    { keys: '7', display: '7' },
    { keys: '123', display: '123' },
    { keys: '0', display: '0' },
    { keys: '007', display: '7' },
    { keys: '.', display: '0.' },
    { keys: '0.5', display: '0.5' },
    { keys: '.5', display: '0.5' },
    { keys: '1.2.3', display: '1.23' },
    { keys: '10.0', display: '10.0' },
    { keys: '1.', display: '1.' },

    { keys: '±', display: '-0' },
    { keys: '±5', display: '-5' },
    { keys: '±.5', display: '-0.5' },
    { keys: '5±', display: '-5' },
    { keys: '5±±', display: '5' },
    { keys: '1.5±', display: '-1.5' },

    { keys: '123⌫', display: '12' },
    { keys: '1⌫', display: '0' },
    { keys: '⌫', display: '0' },
    { keys: '5±⌫', display: '0' },
    { keys: '1.⌫', display: '1' },
    { keys: '12±⌫', display: '-1' },

    { keys: '123C', display: '0' },
    { keys: '1.5±C7', display: '7' },
  ])('"$keys" shows $display', ({ keys, display }) => {
    expect(press(keys).display).toBe(display)
  })

  it('clear returns the exact initial state', () => {
    expect(press('12.3±C')).toEqual(initialState)
  })

  it('does not mutate the previous state', () => {
    const before = press('12')
    const snapshot = { ...before }

    calculatorReducer(before, { type: 'digit', digit: '3' })

    expect(before).toEqual(snapshot)
  })
})

describe('calculatorReducer after a result is shown', () => {
  const showingResult: CalculatorState = { ...initialState, display: '42', overwrite: true }

  it.each([
    { keys: '7', display: '7' },
    { keys: '.', display: '0.' },
    { keys: '⌫', display: '42' },
    { keys: '±', display: '-42' },
    { keys: 'C', display: '0' },
  ])('"$keys" shows $display', ({ keys, display }) => {
    expect(press(keys, { from: showingResult }).display).toBe(display)
  })

  it('keeps overwrite after ± so the next digit still starts a fresh number', () => {
    expect(press('±', { from: showingResult })).toMatchObject({ display: '-42', overwrite: true })
  })

  it('starts typing a fresh number after the first digit', () => {
    expect(press('75', { from: showingResult })).toMatchObject({ display: '75', overwrite: false })
  })
})

describe('calculatorReducer length limit', () => {
  const full = '9'.repeat(MAX_INPUT_LENGTH)

  it('stops accepting digits at the backend limit', () => {
    const state = press(full + '9')

    expect(state.display).toBe(full)
  })

  it('does not add a decimal point that would exceed the limit', () => {
    expect(press(full + '.').display).toBe(full)
  })

  it('does not add a minus sign that would exceed the limit', () => {
    expect(press(full + '±').display).toBe(full)
  })

  it('counts the sign and the point, like the backend does', () => {
    const state = press('±' + '9'.repeat(MAX_INPUT_LENGTH - 3) + '.99')

    expect(state.display).toHaveLength(MAX_INPUT_LENGTH)
    expect(state.display.endsWith('.9')).toBe(true)
  })
})
