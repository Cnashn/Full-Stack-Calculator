import { describe, expect, it } from 'vitest'
import { actionForKey } from './keyboard'

const plain = { ctrlKey: false, metaKey: false, altKey: false }

describe('actionForKey', () => {
  it.each([
    { key: '7', action: { type: 'digit', digit: '7' } },
    { key: '0', action: { type: 'digit', digit: '0' } },
    { key: '.', action: { type: 'decimal' } },
    { key: ',', action: { type: 'decimal' } },
    { key: '+', action: { type: 'operator', operation: 'add' } },
    { key: '-', action: { type: 'operator', operation: 'subtract' } },
    { key: '*', action: { type: 'operator', operation: 'multiply' } },
    { key: '/', action: { type: 'operator', operation: 'divide' } },
    { key: '^', action: { type: 'operator', operation: 'power' } },
    { key: '%', action: { type: 'unary', operation: 'percent' } },
    { key: '=', action: { type: 'equals' } },
    { key: 'Enter', action: { type: 'equals' } },
    { key: 'Backspace', action: { type: 'backspace' } },
    { key: 'Escape', action: { type: 'clear' } },
    { key: 'Delete', action: { type: 'clear' } },
  ])('maps "$key"', ({ key, action }) => {
    expect(actionForKey({ key, ...plain })).toEqual(action)
  })

  it.each(['a', 'Tab', 'ArrowLeft', ' ', 'F5', '12'])('ignores "%s"', (key) => {
    expect(actionForKey({ key, ...plain })).toBeNull()
  })

  it.each([
    { ctrlKey: true, metaKey: false, altKey: false },
    { ctrlKey: false, metaKey: true, altKey: false },
    { ctrlKey: false, metaKey: false, altKey: true },
  ])('leaves shortcuts with modifiers to the browser', (modifiers) => {
    expect(actionForKey({ key: 'c', ...modifiers })).toBeNull()
    expect(actionForKey({ key: '5', ...modifiers })).toBeNull()
  })
})
