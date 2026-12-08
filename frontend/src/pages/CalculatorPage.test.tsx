import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CalculatorPage } from './CalculatorPage'

type Responder = (path: string, body: Record<string, string>) => [number, unknown]

function serve(responder: Responder) {
  const fetchMock = vi.fn((url: string, init: RequestInit) => {
    const [status, body] = responder(url, JSON.parse(init.body as string) as Record<string, string>)
    return Promise.resolve(new Response(JSON.stringify(body), { status }))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function display() {
  return screen.getByRole('status')
}

beforeEach(() => {
  serve((path, { a, b }) => {
    if (path === '/api/v1/divide' && b === '0') {
      return [422, { error: { code: 'DIVISION_BY_ZERO', message: 'cannot divide by zero' } }]
    }
    if (path === '/api/v1/add') return [200, { result: String(Number(a) + Number(b)) }]
    if (path === '/api/v1/sqrt') return [200, { result: '3' }]
    return [500, { error: { code: 'INTERNAL_ERROR', message: 'something went wrong' } }]
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CalculatorPage', () => {
  it('calculates with the keypad', async () => {
    const user = userEvent.setup()
    render(<CalculatorPage />)

    for (const name of ['2', 'add', '3', 'equals']) {
      await user.click(screen.getByRole('button', { name }))
    }

    await waitFor(() => {
      expect(display()).toHaveTextContent('5')
    })
  })

  it('shows the pending expression while typing the second number', async () => {
    const user = userEvent.setup()
    render(<CalculatorPage />)

    await user.click(screen.getByRole('button', { name: '5' }))
    await user.click(screen.getByRole('button', { name: 'add' }))
    await user.click(screen.getByRole('button', { name: '3' }))

    expect(screen.getByText('5 +')).toBeInTheDocument()
    expect(screen.getByText('5 plus')).toHaveClass('sr-only')
    expect(display()).toHaveTextContent('3')
  })

  it('calculates with the keyboard, including / and Enter', async () => {
    const user = userEvent.setup()
    render(<CalculatorPage />)

    await user.keyboard('1/0{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent("Can't divide by zero")
  })

  it('clears with Escape', async () => {
    const user = userEvent.setup()
    render(<CalculatorPage />)

    await user.keyboard('42{Escape}')

    expect(display()).toHaveTextContent('0')
  })

  it('does not double-press when Enter activates a focused button', async () => {
    const fetchMock = serve(() => [200, { result: '3' }])
    const user = userEvent.setup()
    render(<CalculatorPage />)

    await user.keyboard('9')
    screen.getByRole('button', { name: 'square root' }).focus()
    await user.keyboard('{Enter}')

    await waitFor(() => {
      expect(display()).toHaveTextContent('3')
    })
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/sqrt')
  })

  it('lets Space activate a focused button without typing anything else', async () => {
    const user = userEvent.setup()
    render(<CalculatorPage />)

    screen.getByRole('button', { name: '7' }).focus()
    await user.keyboard(' ')

    expect(display()).toHaveTextContent('7')
  })

  it('ignores keys that are not calculator keys', async () => {
    const user = userEvent.setup()
    render(<CalculatorPage />)

    await user.keyboard('5abc')

    expect(display()).toHaveTextContent('5')
  })

  it('stops listening to the keyboard after unmount', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<CalculatorPage />)
    unmount()

    await user.keyboard('2+3{Enter}')

    expect(fetch).not.toHaveBeenCalled()
  })

  it('has a page heading for screen readers', () => {
    render(<CalculatorPage />)

    expect(screen.getByRole('heading', { name: 'Calculator' })).toBeInTheDocument()
  })
})
