import type { CalculatorAction, Digit } from './reducer'

export type KeyVariant = 'digit' | 'function' | 'operator' | 'equals'

export interface KeyDefinition {
  label: string
  name: string
  action: CalculatorAction
  variant: KeyVariant
  wide?: boolean
}

function digit(value: Digit): KeyDefinition {
  return { label: value, name: value, action: { type: 'digit', digit: value }, variant: 'digit' }
}

export const KEYS: KeyDefinition[] = [
  { label: 'C', name: 'clear', action: { type: 'clear' }, variant: 'function' },
  { label: '⌫', name: 'backspace', action: { type: 'backspace' }, variant: 'function' },
  { label: '√', name: 'square root', action: { type: 'unary', operation: 'sqrt' }, variant: 'function' },
  { label: 'xʸ', name: 'x to the power of y', action: { type: 'operator', operation: 'power' }, variant: 'operator' },

  digit('7'),
  digit('8'),
  digit('9'),
  { label: '÷', name: 'divide', action: { type: 'operator', operation: 'divide' }, variant: 'operator' },

  digit('4'),
  digit('5'),
  digit('6'),
  { label: '×', name: 'multiply', action: { type: 'operator', operation: 'multiply' }, variant: 'operator' },

  digit('1'),
  digit('2'),
  digit('3'),
  { label: '−', name: 'subtract', action: { type: 'operator', operation: 'subtract' }, variant: 'operator' },

  { label: '%', name: 'percent', action: { type: 'unary', operation: 'percent' }, variant: 'function' },
  digit('0'),
  { label: '.', name: 'decimal point', action: { type: 'decimal' }, variant: 'digit' },
  { label: '+', name: 'add', action: { type: 'operator', operation: 'add' }, variant: 'operator' },

  { label: '±', name: 'toggle sign', action: { type: 'toggleSign' }, variant: 'function' },
  { label: '=', name: 'equals', action: { type: 'equals' }, variant: 'equals', wide: true },
]
