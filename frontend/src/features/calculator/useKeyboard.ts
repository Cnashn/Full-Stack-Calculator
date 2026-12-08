import { useEffect } from 'react'
import { actionForKey } from './keyboard'
import type { Dispatch } from './useCalculator'

export function useKeyboard(dispatch: Dispatch) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const activatesFocusedButton =
        event.target instanceof HTMLButtonElement && (event.key === 'Enter' || event.key === ' ')
      if (activatesFocusedButton) return

      const action = actionForKey(event)
      if (!action) return
      event.preventDefault()
      dispatch(action)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [dispatch])
}
