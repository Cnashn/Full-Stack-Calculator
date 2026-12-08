import type { BinaryOperation, CalculationRequest, ErrorCode } from '../../api/types'

export const MAX_INPUT_LENGTH = 64

export type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'

export interface PendingOperation {
  operation: BinaryOperation
  left: string
}

export interface InFlightRequest {
  id: number
  request: CalculationRequest
  nextOperation: BinaryOperation | null
}

export interface CalculatorState {
  display: string
  overwrite: boolean
  pendingOperation: PendingOperation | null
  inFlight: InFlightRequest | null
  nextRequestId: number
  errorCode: ErrorCode | null
}

export type CalculatorStatus = 'idle' | 'pending' | 'error'

export type CalculatorAction =
  | { type: 'digit'; digit: Digit }
  | { type: 'decimal' }
  | { type: 'toggleSign' }
  | { type: 'backspace' }
  | { type: 'clear' }
  | { type: 'operator'; operation: BinaryOperation }
  | { type: 'equals' }
  | { type: 'resolved'; id: number; result: string }
  | { type: 'rejected'; id: number; code: ErrorCode }

export const initialState: CalculatorState = {
  display: '0',
  overwrite: false,
  pendingOperation: null,
  inFlight: null,
  nextRequestId: 1,
  errorCode: null,
}

export function statusOf(state: CalculatorState): CalculatorStatus {
  if (state.inFlight) return 'pending'
  if (state.errorCode) return 'error'
  return 'idle'
}

export function toOperand(display: string): string {
  const trimmed = display.endsWith('.') ? display.slice(0, -1) : display
  return trimmed === '' || trimmed === '-' ? '0' : trimmed
}

export function calculatorReducer(state: CalculatorState, action: CalculatorAction): CalculatorState {
  switch (action.type) {
    case 'clear':
      return { ...initialState, nextRequestId: state.nextRequestId }
    case 'resolved':
      return isCurrent(state, action.id) ? applyResult(state, action.result) : state
    case 'rejected':
      return isCurrent(state, action.id) ? applyError(state, action.code) : state
  }

  if (state.inFlight) {
    return state
  }

  switch (action.type) {
    case 'digit':
      return inputDigit(clearError(state), action.digit)
    case 'decimal':
      return inputDecimal(clearError(state))
  }

  if (state.errorCode) {
    return state
  }

  switch (action.type) {
    case 'toggleSign':
      return toggleSign(state)
    case 'backspace':
      return backspace(state)
    case 'operator':
      return chooseOperator(state, action.operation)
    case 'equals':
      return equals(state)
  }
}

function isCurrent(state: CalculatorState, id: number): boolean {
  return state.inFlight?.id === id
}

function clearError(state: CalculatorState): CalculatorState {
  return state.errorCode ? { ...state, errorCode: null } : state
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

function chooseOperator(state: CalculatorState, operation: BinaryOperation): CalculatorState {
  const { pendingOperation } = state
  if (!pendingOperation) {
    return { ...state, pendingOperation: { operation, left: toOperand(state.display) }, overwrite: true }
  }
  if (state.overwrite) {
    return { ...state, pendingOperation: { ...pendingOperation, operation } }
  }
  return startRequest(state, completePending(state, pendingOperation), operation)
}

function equals(state: CalculatorState): CalculatorState {
  const { pendingOperation } = state
  if (!pendingOperation || state.overwrite) {
    return state
  }
  return startRequest(state, completePending(state, pendingOperation), null)
}

function completePending(state: CalculatorState, pending: PendingOperation): CalculationRequest {
  return { operation: pending.operation, a: pending.left, b: toOperand(state.display) }
}

function startRequest(
  state: CalculatorState,
  request: CalculationRequest,
  nextOperation: BinaryOperation | null,
): CalculatorState {
  return {
    ...state,
    inFlight: { id: state.nextRequestId, request, nextOperation },
    nextRequestId: state.nextRequestId + 1,
  }
}

function applyResult(state: CalculatorState, result: string): CalculatorState {
  const next = state.inFlight?.nextOperation ?? null
  return {
    ...state,
    display: result,
    overwrite: true,
    inFlight: null,
    pendingOperation: next ? { operation: next, left: result } : null,
  }
}

function applyError(state: CalculatorState, code: ErrorCode): CalculatorState {
  return {
    ...state,
    display: '0',
    overwrite: true,
    inFlight: null,
    pendingOperation: null,
    errorCode: code,
  }
}
