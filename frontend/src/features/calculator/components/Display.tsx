import { useLayoutEffect, useRef } from 'react'
import { displaySizeClass, formatNumber } from '../format'

interface DisplayProps {
  value: string
  expression: string | null
  spokenExpression: string | null
  pending: boolean
  errorMessage: string | null
}

export function Display({ value, expression, spokenExpression, pending, errorMessage }: DisplayProps) {
  const shown = formatNumber(value)
  const outputRef = useRef<HTMLOutputElement>(null)
  useLayoutEffect(() => {
    const output = outputRef.current
    if (output) output.scrollLeft = output.scrollWidth
  }, [shown])
  return (
    <section aria-label="Display" className="flex flex-col gap-1 rounded-2xl bg-gray-900 px-4 py-3">
      <p className="min-h-6 truncate text-right text-base text-gray-400" title={expression ?? undefined}>
        <span aria-hidden="true">{expression}</span>
        <span className="sr-only">{spokenExpression}</span>
      </p>
      <output
        ref={outputRef}
        aria-live="polite"
        aria-atomic="true"
        tabIndex={0}
        title={shown}
        className={`block overflow-x-auto overflow-y-hidden whitespace-nowrap rounded text-right font-light tabular-nums text-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${displaySizeClass(value)}`}
      >
        {shown}
      </output>
      <StatusLine pending={pending} errorMessage={errorMessage} />
    </section>
  )
}

function StatusLine({ pending, errorMessage }: Pick<DisplayProps, 'pending' | 'errorMessage'>) {
  if (errorMessage) {
    return (
      <p role="alert" className="min-h-5 text-right text-sm break-words text-red-400">
        {errorMessage}
      </p>
    )
  }
  return <p className="min-h-5 text-right text-sm text-gray-400">{pending ? 'Calculating…' : ''}</p>
}
