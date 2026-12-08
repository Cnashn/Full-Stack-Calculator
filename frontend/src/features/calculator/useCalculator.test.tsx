import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { keyAction } from '../../test/calculatorKeys'
import { useCalculator } from './useCalculator'

interface PendingCall {
  url: string
  body: unknown
  respond: (status: number, body: unknown) => void
  fail: () => void
}

let calls: PendingCall[] = []

function controllableFetch(url: string, init: RequestInit): Promise<Response> {
  return new Promise((resolve, reject) => {
    calls.push({
      url,
      body: JSON.parse(init.body as string),
      respond: (status, body) => {
        resolve(new Response(JSON.stringify(body), { status }))
      },
      fail: () => {
        reject(new TypeError('Failed to fetch'))
      },
    })
  })
}

function lastCall(): PendingCall {
  const call = calls.at(-1)
  if (!call) throw new Error('no request was sent')
  return call
}

async function flushResponses() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

function setup(wrapper?: (props: { children: ReactNode }) => ReactNode) {
  const hook = renderHook(() => useCalculator(), { wrapper })
  const type = (keys: string) => {
    act(() => {
      for (const key of Array.from(keys)) hook.result.current.dispatch(keyAction(key))
    })
  }
  return { ...hook, type }
}

beforeEach(() => {
  calls = []
  vi.stubGlobal('fetch', vi.fn(controllableFetch))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useCalculator', () => {
  it('sends one request on = and shows the result', async () => {
    const { result, type } = setup()

    type('2+3=')

    expect(calls).toHaveLength(1)
    expect(lastCall()).toMatchObject({ url: '/api/v1/add', body: { a: '2', b: '3' } })
    expect(result.current.status).toBe('pending')

    lastCall().respond(200, { result: '5' })

    await waitFor(() => {
      expect(result.current.state.display).toBe('5')
    })
    expect(result.current.status).toBe('idle')
    expect(result.current.errorMessage).toBeNull()
  })

  it('chains left to right with one request per step', async () => {
    const { result, type } = setup()

    type('2+3×')
    lastCall().respond(200, { result: '5' })
    await waitFor(() => {
      expect(result.current.status).toBe('idle')
    })
    type('4=')

    expect(calls.map((c) => c.body)).toEqual([
      { a: '2', b: '3' },
      { a: '5', b: '4' },
    ])
    lastCall().respond(200, { result: '20' })
    await waitFor(() => {
      expect(result.current.state.display).toBe('20')
    })
  })

  it('shows the user message for a server error', async () => {
    const { result, type } = setup()

    type('1÷0=')
    lastCall().respond(422, { error: { code: 'DIVISION_BY_ZERO', message: 'cannot divide by zero' } })

    await waitFor(() => {
      expect(result.current.status).toBe('error')
    })
    expect(result.current.errorMessage).toBe("Can't divide by zero")
  })

  it('shows the user message when the server cannot be reached', async () => {
    const { result, type } = setup()

    type('1+1=')
    lastCall().fail()

    await waitFor(() => {
      expect(result.current.errorMessage).toBe("Can't reach the server. Check your connection")
    })
  })

  it('ignores a response that arrives after C', async () => {
    const { result, type } = setup()

    type('2+3=')
    const stale = lastCall()
    type('C7')
    stale.respond(200, { result: '5' })
    await flushResponses()

    expect(result.current.state.display).toBe('7')
    expect(result.current.status).toBe('idle')
  })

  it('sends a single request under StrictMode', () => {
    const { type } = setup(({ children }) => <StrictMode>{children}</StrictMode>)

    type('2+3=')

    expect(calls).toHaveLength(1)
  })

  it('does not send while a request is pending', () => {
    const { type } = setup()

    type('2+3==+√')

    expect(calls).toHaveLength(1)
  })

  it('does not fail when the response arrives after unmount', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { type, unmount } = setup()

    type('2+3=')
    unmount()
    lastCall().respond(200, { result: '5' })
    await flushResponses()

    expect(consoleError).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })
})
