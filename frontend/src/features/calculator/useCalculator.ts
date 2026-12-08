import { useState } from 'react'
import { calculate } from '../../api/client'
import { ERROR_MESSAGES } from './errorMessages'
import {
  calculatorReducer,
  initialState,
  statusOf,
  type CalculatorAction,
  type CalculatorState,
  type CalculatorStatus,
} from './reducer'

export type Dispatch = (action: CalculatorAction) => void

export interface Calculator {
  state: CalculatorState
  status: CalculatorStatus
  errorMessage: string | null
  dispatch: Dispatch
}

export function useCalculator(): Calculator {
  const [state, setState] = useState(initialState)
  const [dispatch] = useState(() => createDispatcher(setState))

  return {
    state,
    status: statusOf(state),
    errorMessage: state.errorCode ? ERROR_MESSAGES[state.errorCode] : null,
    dispatch,
  }
}

export function createDispatcher(onChange: (state: CalculatorState) => void): Dispatch {
  let current = initialState

  const dispatch: Dispatch = (action) => {
    const previous = current
    current = calculatorReducer(previous, action)
    onChange(current)

    const { inFlight } = current
    if (inFlight && inFlight.id !== previous.inFlight?.id) {
      void calculate(inFlight.request).then((outcome) => {
        dispatch(
          outcome.ok
            ? { type: 'resolved', id: inFlight.id, result: outcome.result }
            : { type: 'rejected', id: inFlight.id, code: outcome.code },
        )
      })
    }
  }

  return dispatch
}
