import { KEYS } from '../keys'
import type { CalculatorAction } from '../reducer'
import { Button } from './Button'

interface KeypadProps {
  pending: boolean
  onPress: (action: CalculatorAction) => void
}

export function Keypad({ pending, onPress }: KeypadProps) {
  return (
    <div role="group" aria-label="Keypad" className="grid grid-cols-4 gap-2">
      {KEYS.map((key) => (
        <Button
          key={key.name}
          label={key.label}
          name={key.name}
          variant={key.variant}
          wide={key.wide}
          dimmed={pending && key.action.type !== 'clear'}
          onPress={() => {
            onPress(key.action)
          }}
        />
      ))}
    </div>
  )
}
