export const MAX_INPUT_LENGTH = 64

export type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'

export interface CalculatorState {
  display: string
  overwrite: boolean
}

export type CalculatorAction =
  | { type: 'digit'; digit: Digit }
  | { type: 'decimal' }
  | { type: 'toggleSign' }
  | { type: 'backspace' }
  | { type: 'clear' }

export const initialState: CalculatorState = { display: '0', overwrite: false }

export function calculatorReducer(state: CalculatorState, action: CalculatorAction): CalculatorState {
  switch (action.type) {
    case 'digit':
      return inputDigit(state, action.digit)
    case 'decimal':
      return inputDecimal(state)
    case 'toggleSign':
      return toggleSign(state)
    case 'backspace':
      return backspace(state)
    case 'clear':
      return initialState
  }
}

function inputDigit(state: CalculatorState, digit: Digit): CalculatorState {
  if (state.overwrite) {
    return { ...state, display: digit, overwrite: false }
  }
  if (state.display === '0' || state.display === '-0') {
    return { ...state, display: state.display.replace('0', digit) }
  }
  return append(state, digit)
}

function inputDecimal(state: CalculatorState): CalculatorState {
  if (state.overwrite) {
    return { ...state, display: '0.', overwrite: false }
  }
  if (state.display.includes('.')) {
    return state
  }
  return append(state, '.')
}

function toggleSign(state: CalculatorState): CalculatorState {
  const { display } = state
  if (display.startsWith('-')) {
    return { ...state, display: display.slice(1) }
  }
  if (display.length >= MAX_INPUT_LENGTH) {
    return state
  }
  return { ...state, display: '-' + display }
}

function backspace(state: CalculatorState): CalculatorState {
  if (state.overwrite) {
    return state
  }
  const shorter = state.display.slice(0, -1)
  return { ...state, display: shorter === '' || shorter === '-' ? '0' : shorter }
}

function append(state: CalculatorState, text: string): CalculatorState {
  if (state.display.length + text.length > MAX_INPUT_LENGTH) {
    return state
  }
  return { ...state, display: state.display + text }
}
