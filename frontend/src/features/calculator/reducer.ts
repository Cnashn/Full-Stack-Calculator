import type { BinaryOperation, CalculationRequest, ErrorCode, UnaryOperation } from '../../api/types'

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
  keepsPending: boolean
}

export interface CalculatorState {
  display: string
  overwrite: boolean
  awaitingOperand: boolean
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
  | { type: 'unary'; operation: UnaryOperation }
  | { type: 'equals' }
  | { type: 'resolved'; id: number; result: string }
  | { type: 'rejected'; id: number; code: ErrorCode }

export const initialState: CalculatorState = {
  display: '0',
  overwrite: false,
  awaitingOperand: false,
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
    case 'backspace':
      return backspace(state)
    case 'toggleSign':
      return guardLength(state, toggleSign)
    case 'operator':
      return guardLength(state, (s) => chooseOperator(s, action.operation))
    case 'unary':
      return guardLength(state, (s) => applyUnary(s, action.operation))
    case 'equals':
      return equals(state)
  }
}

function isCurrent(state: CalculatorState, id: number): boolean {
  return state.inFlight?.id === id
}

function isTooLongToUse(display: string): boolean {
  return toOperand(display).length > MAX_INPUT_LENGTH
}

function guardLength(state: CalculatorState, next: (s: CalculatorState) => CalculatorState): CalculatorState {
  return isTooLongToUse(state.display) ? applyError(state, 'RESULT_TOO_LONG_TO_CONTINUE') : next(state)
}

function clearError(state: CalculatorState): CalculatorState {
  return state.errorCode ? { ...state, errorCode: null } : state
}

function inputDigit(state: CalculatorState, digit: Digit): CalculatorState {
  const typing = { ...state, awaitingOperand: false }
  if (state.overwrite) {
    return { ...typing, display: digit, overwrite: false }
  }
  if (state.display === '0' || state.display === '-0') {
    return { ...typing, display: state.display.replace('0', digit) }
  }
  return append(typing, digit)
}

function inputDecimal(state: CalculatorState): CalculatorState {
  const typing = { ...state, awaitingOperand: false }
  if (state.overwrite) {
    return { ...typing, display: '0.', overwrite: false }
  }
  if (state.display.includes('.')) {
    return typing
  }
  return append(typing, '.')
}

function toggleSign(state: CalculatorState): CalculatorState {
  const { display } = state
  if (state.awaitingOperand) {
    return { ...state, display: '-0', overwrite: false, awaitingOperand: false }
  }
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
    return {
      ...state,
      pendingOperation: { operation, left: toOperand(state.display) },
      overwrite: true,
      awaitingOperand: true,
    }
  }
  if (state.awaitingOperand) {
    return { ...state, pendingOperation: { ...pendingOperation, operation } }
  }
  return startRequest(state, completePending(state, pendingOperation), operation)
}

function applyUnary(state: CalculatorState, operation: UnaryOperation): CalculatorState {
  return startRequest(state, { operation, a: toOperand(state.display) }, null, true)
}

function equals(state: CalculatorState): CalculatorState {
  const { pendingOperation } = state
  if (!pendingOperation || state.awaitingOperand) {
    return state
  }
  return guardLength(state, (s) => startRequest(s, completePending(s, pendingOperation), null))
}

function completePending(state: CalculatorState, pending: PendingOperation): CalculationRequest {
  return { operation: pending.operation, a: pending.left, b: toOperand(state.display) }
}

function startRequest(
  state: CalculatorState,
  request: CalculationRequest,
  nextOperation: BinaryOperation | null,
  keepsPending = false,
): CalculatorState {
  return {
    ...state,
    inFlight: { id: state.nextRequestId, request, nextOperation, keepsPending },
    nextRequestId: state.nextRequestId + 1,
  }
}

function applyResult(state: CalculatorState, result: string): CalculatorState {
  const finished = { ...state, display: result, overwrite: true, inFlight: null }
  if (state.inFlight?.keepsPending) {
    return { ...finished, awaitingOperand: false }
  }
  const next = state.inFlight?.nextOperation ?? null
  if (!next) {
    return { ...finished, pendingOperation: null, awaitingOperand: false }
  }
  if (isTooLongToUse(result)) {
    return applyError(finished, 'RESULT_TOO_LONG_TO_CONTINUE')
  }
  return { ...finished, pendingOperation: { operation: next, left: result }, awaitingOperand: true }
}

function applyError(state: CalculatorState, code: ErrorCode): CalculatorState {
  return {
    ...state,
    display: '0',
    overwrite: true,
    awaitingOperand: false,
    inFlight: null,
    pendingOperation: null,
    errorCode: code,
  }
}
