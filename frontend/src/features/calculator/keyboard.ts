import type { CalculatorAction, Digit } from './reducer'

const KEYBOARD_ACTIONS: Record<string, CalculatorAction> = {
  '.': { type: 'decimal' },
  ',': { type: 'decimal' },
  '+': { type: 'operator', operation: 'add' },
  '-': { type: 'operator', operation: 'subtract' },
  '*': { type: 'operator', operation: 'multiply' },
  '/': { type: 'operator', operation: 'divide' },
  '^': { type: 'operator', operation: 'power' },
  '%': { type: 'unary', operation: 'percent' },
  '=': { type: 'equals' },
  Enter: { type: 'equals' },
  Backspace: { type: 'backspace' },
  Escape: { type: 'clear' },
  Delete: { type: 'clear' },
}

export interface KeyPress {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
}

export function actionForKey({ key, ctrlKey, metaKey, altKey }: KeyPress): CalculatorAction | null {
  if (ctrlKey || metaKey || altKey) return null
  if (/^\d$/.test(key)) return { type: 'digit', digit: key as Digit }
  return KEYBOARD_ACTIONS[key] ?? null
}
