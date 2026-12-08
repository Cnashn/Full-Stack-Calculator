import { Display } from '../features/calculator/components/Display'
import { Keypad } from '../features/calculator/components/Keypad'
import { expressionOf, spokenExpressionOf } from '../features/calculator/format'
import { useCalculator } from '../features/calculator/useCalculator'
import { useKeyboard } from '../features/calculator/useKeyboard'

export function CalculatorPage() {
  const { state, status, errorMessage, dispatch } = useCalculator()
  useKeyboard(dispatch)
  const pending = status === 'pending'

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gray-950 p-4 text-gray-50">
      <div className="flex w-full max-w-sm flex-col gap-4">
        <h1 className="sr-only">Calculator</h1>
        <Display
          value={state.display}
          expression={expressionOf(state)}
          spokenExpression={spokenExpressionOf(state)}
          pending={pending}
          errorMessage={errorMessage}
        />
        <Keypad pending={pending} onPress={dispatch} />
      </div>
    </main>
  )
}
