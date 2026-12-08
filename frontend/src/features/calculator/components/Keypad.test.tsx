import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { KEYS } from '../keys'
import type { CalculatorAction } from '../reducer'
import { Keypad } from './Keypad'

function renderKeypad(pending = false) {
  const onPress = vi.fn<(action: CalculatorAction) => void>()
  render(<Keypad pending={pending} onPress={onPress} />)
  return { onPress, user: userEvent.setup() }
}

describe('Keypad', () => {
  it('renders one button per key', () => {
    renderKeypad()

    expect(screen.getAllByRole('button')).toHaveLength(KEYS.length)
  })

  it.each([
    { name: '7', action: { type: 'digit', digit: '7' } },
    { name: '0', action: { type: 'digit', digit: '0' } },
    { name: 'decimal point', action: { type: 'decimal' } },
    { name: 'toggle sign', action: { type: 'toggleSign' } },
    { name: 'backspace', action: { type: 'backspace' } },
    { name: 'clear', action: { type: 'clear' } },
    { name: 'add', action: { type: 'operator', operation: 'add' } },
    { name: 'subtract', action: { type: 'operator', operation: 'subtract' } },
    { name: 'multiply', action: { type: 'operator', operation: 'multiply' } },
    { name: 'divide', action: { type: 'operator', operation: 'divide' } },
    { name: 'x to the power of y', action: { type: 'operator', operation: 'power' } },
    { name: 'square root', action: { type: 'unary', operation: 'sqrt' } },
    { name: 'percent', action: { type: 'unary', operation: 'percent' } },
    { name: 'equals', action: { type: 'equals' } },
  ])('the "$name" button sends its action', async ({ name, action }) => {
    const { onPress, user } = renderKeypad()

    await user.click(screen.getByRole('button', { name }))

    expect(onPress).toHaveBeenCalledExactlyOnceWith(action)
  })

  it('gives every button an accessible name and a 44px+ touch target', () => {
    renderKeypad()

    for (const key of KEYS) {
      expect(screen.getByRole('button', { name: key.name })).toHaveClass('min-h-14')
    }
  })

  it('has every digit', () => {
    renderKeypad()

    for (const digit of '0123456789') {
      expect(screen.getByRole('button', { name: digit })).toBeInTheDocument()
    }
  })

  it('dims and marks every key but C as unavailable while a request is pending', () => {
    renderKeypad(true)

    const seven = screen.getByRole('button', { name: '7' })
    const clear = screen.getByRole('button', { name: 'clear' })
    expect(seven).toHaveClass('opacity-50')
    expect(seven).toHaveAttribute('aria-disabled', 'true')
    expect(clear).not.toHaveClass('opacity-50')
    expect(clear).not.toHaveAttribute('aria-disabled')
  })

  it('keeps the visible letters of xʸ in its accessible name', () => {
    renderKeypad()

    const power = screen.getByRole('button', { name: 'x to the power of y' })
    expect(power).toHaveTextContent('xʸ')
  })

  it('keeps buttons focusable and clickable while pending, so C still works', async () => {
    const { onPress, user } = renderKeypad(true)

    await user.click(screen.getByRole('button', { name: 'clear' }))

    expect(screen.getByRole('button', { name: 'clear' })).toBeEnabled()
    expect(onPress).toHaveBeenCalledWith({ type: 'clear' })
  })

  it('has no unavailable keys when idle', () => {
    renderKeypad()

    for (const button of screen.getAllByRole('button')) {
      expect(button).not.toHaveAttribute('aria-disabled')
      expect(button).not.toHaveClass('opacity-50')
    }
  })
})
