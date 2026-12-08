import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ERROR_MESSAGES } from '../errorMessages'
import { Display } from './Display'

const idle = { value: '0', expression: null, spokenExpression: null, pending: false, errorMessage: null }

describe('Display', () => {
  it('shows the value in a live region', () => {
    render(<Display {...idle} value="42" />)

    const output = screen.getByRole('status')
    expect(output).toHaveTextContent('42')
    expect(output).toHaveAttribute('aria-live', 'polite')
    expect(output).toHaveAttribute('aria-atomic', 'true')
  })

  it('can be focused so keyboard users can scroll a long value', () => {
    render(<Display {...idle} value={'1'.repeat(90)} />)

    expect(screen.getByRole('status')).toHaveAttribute('tabindex', '0')
  })

  it('scrolls a long value to its newest digits', () => {
    const { rerender } = render(<Display {...idle} value="1" />)
    const output = screen.getByRole('status')
    Object.defineProperty(output, 'scrollWidth', { value: 900 })

    rerender(<Display {...idle} value={'1'.repeat(40)} />)

    expect(output.scrollLeft).toBe(900)
  })

  it('shows negative numbers with a real minus sign', () => {
    render(<Display {...idle} value="-5" />)

    expect(screen.getByRole('status')).toHaveTextContent('−5')
  })

  it('gives the expression line words for screen readers', () => {
    render(<Display {...idle} expression="2 ^" spokenExpression="2 to the power of" />)

    expect(screen.getByText('2 to the power of')).toHaveClass('sr-only')
    expect(screen.getByText('2 ^')).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows the pending expression above the value', () => {
    render(<Display {...idle} value="3" expression="50 +" />)

    expect(screen.getByText('50 +')).toBeInTheDocument()
  })

  it('keeps the full value in the title for long results', () => {
    const long = '1'.repeat(90)
    render(<Display {...idle} value={long} />)

    const output = screen.getByRole('status')
    expect(output).toHaveAttribute('title', long)
    expect(output).toHaveClass('overflow-x-auto', 'text-lg')
  })

  it('announces errors as an alert', () => {
    render(<Display {...idle} errorMessage="Can't divide by zero" />)

    expect(screen.getByRole('alert')).toHaveTextContent("Can't divide by zero")
  })

  it('lets the longest error message wrap instead of overflowing', () => {
    const longest = Object.values(ERROR_MESSAGES).reduce((a, b) => (b.length > a.length ? b : a))
    render(<Display {...idle} errorMessage={longest} />)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(longest)
    expect(alert).toHaveClass('break-words')
    expect(alert).not.toHaveClass('whitespace-nowrap', 'truncate')
  })

  it('says it is calculating while a request is pending', () => {
    render(<Display {...idle} pending />)

    expect(screen.getByText('Calculating…')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
