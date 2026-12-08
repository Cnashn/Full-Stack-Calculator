import type { BinaryOperation } from '../../api/types'
import type { CalculatorState } from './reducer'

export const OPERATION_SYMBOLS: Record<BinaryOperation, string> = {
  add: '+',
  subtract: '−',
  multiply: '×',
  divide: '÷',
  power: '^',
}

export const OPERATION_WORDS: Record<BinaryOperation, string> = {
  add: 'plus',
  subtract: 'minus',
  multiply: 'times',
  divide: 'divided by',
  power: 'to the power of',
}

export function formatNumber(value: string): string {
  return value.replace(/^-/, '−')
}

export function expressionOf(state: CalculatorState): string | null {
  const pending = state.pendingOperation
  return pending ? `${formatNumber(pending.left)} ${OPERATION_SYMBOLS[pending.operation]}` : null
}

export function spokenExpressionOf(state: CalculatorState): string | null {
  const pending = state.pendingOperation
  return pending ? `${pending.left} ${OPERATION_WORDS[pending.operation]}` : null
}

export function displaySizeClass(value: string): string {
  if (value.length <= 10) return 'text-5xl'
  if (value.length <= 16) return 'text-4xl'
  if (value.length <= 24) return 'text-2xl'
  return 'text-lg'
}
