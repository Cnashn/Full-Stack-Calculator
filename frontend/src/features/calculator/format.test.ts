import { describe, expect, it } from 'vitest'
import { press } from '../../test/calculatorKeys'
import { displaySizeClass, expressionOf, formatNumber, spokenExpressionOf } from './format'

describe('expressionOf', () => {
  it.each([
    { keys: '', expression: null },
    { keys: '50+', expression: '50 +' },
    { keys: '50+3', expression: '50 +' },
    { keys: '7-', expression: '7 −' },
    { keys: '2×', expression: '2 ×' },
    { keys: '9÷', expression: '9 ÷' },
    { keys: '2^', expression: '2 ^' },
    { keys: '1.+', expression: '1 +' },
    { keys: '5±+', expression: '−5 +' },
  ])('"$keys" shows $expression', ({ keys, expression }) => {
    expect(expressionOf(press(keys))).toBe(expression)
  })
})

describe('displaySizeClass', () => {
  it.each([
    { length: 1, size: 'text-5xl' },
    { length: 10, size: 'text-5xl' },
    { length: 11, size: 'text-4xl' },
    { length: 16, size: 'text-4xl' },
    { length: 17, size: 'text-2xl' },
    { length: 24, size: 'text-2xl' },
    { length: 25, size: 'text-lg' },
    { length: 1000, size: 'text-lg' },
  ])('uses $size for $length characters', ({ length, size }) => {
    expect(displaySizeClass('9'.repeat(length))).toBe(size)
  })
})

describe('spokenExpressionOf', () => {
  it.each([
    { keys: '', spoken: null },
    { keys: '50+', spoken: '50 plus' },
    { keys: '7-', spoken: '7 minus' },
    { keys: '2×', spoken: '2 times' },
    { keys: '9÷', spoken: '9 divided by' },
    { keys: '2^', spoken: '2 to the power of' },
  ])('"$keys" reads as $spoken', ({ keys, spoken }) => {
    expect(spokenExpressionOf(press(keys))).toBe(spoken)
  })
})

describe('formatNumber', () => {
  it.each([
    { value: '5', shown: '5' },
    { value: '-5', shown: '−5' },
    { value: '-0.5', shown: '−0.5' },
    { value: '0', shown: '0' },
  ])('shows $value as $shown', ({ value, shown }) => {
    expect(formatNumber(value)).toBe(shown)
  })
})
