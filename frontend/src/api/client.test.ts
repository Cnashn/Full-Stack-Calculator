import { afterEach, describe, expect, it, vi } from 'vitest'
import contract from '../../../contract/examples.json'
import { calculate } from './client'
import { BINARY_OPERATIONS, UNARY_OPERATIONS, type CalculationRequest } from './types'

interface Example {
  name: string
  method: string
  path: string
  body: Record<string, unknown> | null
  status: number
  response: Record<string, unknown>
}

const examples = (contract as Example[]).filter((ex) => ex.method === 'POST')

const someRequest: CalculationRequest = { operation: 'add', a: '1', b: '2' }

function respondWith(status: number, body: unknown) {
  const fetchMock = vi.fn(() =>
    Promise.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function asRequest(ex: Example): CalculationRequest | undefined {
  const name = ex.path.replace('/api/v1/', '')
  const { a, b, ...rest } = ex.body ?? {}
  if (typeof a !== 'string' || Object.keys(rest).length > 0) return undefined
  const binary = BINARY_OPERATIONS.find((op) => op === name)
  if (binary && typeof b === 'string') return { operation: binary, a, b }
  const unary = UNARY_OPERATIONS.find((op) => op === name)
  if (unary && b === undefined) return { operation: unary, a }
  return undefined
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('calculate against the shared API contract', () => {
  it.each(examples)('parses the "$name" response', async (ex) => {
    respondWith(ex.status, ex.response)

    const outcome = await calculate(someRequest)

    if (ex.status === 200) {
      expect(outcome).toEqual({ ok: true, result: ex.response.result })
    } else {
      expect(outcome).toEqual({ ok: false, code: (ex.response.error as { code: string }).code })
    }
  })

  const sendable = examples.flatMap((ex) => {
    const request = asRequest(ex)
    return request ? [{ ex, request }] : []
  })

  it.each(sendable)('sends the "$ex.name" request the way the server expects', async ({ ex, request }) => {
    const fetchMock = respondWith(ex.status, ex.response)

    await calculate(request)

    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(ex.path)
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' })
    expect(JSON.parse(init.body as string)).toEqual(ex.body)
  })

  it.each([...BINARY_OPERATIONS, ...UNARY_OPERATIONS])('has a success example for %s', (operation) => {
    expect(examples.some((ex) => ex.path === `/api/v1/${operation}` && ex.status === 200)).toBe(true)
  })

  it('covers most of the contract with typed requests', () => {
    expect(sendable.length).toBeGreaterThanOrEqual(15)
  })
})

describe('calculate failure modes', () => {
  it('reports a network failure', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))

    expect(await calculate(someRequest)).toEqual({ ok: false, code: 'NETWORK_ERROR' })
  })

  it('reports a timeout when the server does not answer in time', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => {
              reject(init.signal?.reason as Error)
            })
          }),
      ),
    )

    expect(await calculate(someRequest, { timeoutMs: 10 })).toEqual({ ok: false, code: 'TIMEOUT' })
  })

  it('reports a timeout when the body stops arriving after the headers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) => {
        const stalledBody = new ReadableStream({
          start(controller) {
            init.signal?.addEventListener('abort', () => {
              controller.error(init.signal?.reason)
            })
          },
        })
        return Promise.resolve(new Response(stalledBody, { status: 200 }))
      }),
    )

    expect(await calculate(someRequest, { timeoutMs: 10 })).toEqual({ ok: false, code: 'TIMEOUT' })
  })

  it.each([
    { name: 'a non-JSON error page, e.g. a proxy 502', status: 502, body: '<html>Bad Gateway</html>' },
    { name: 'a 200 without a result', status: 200, body: { value: '3' } },
    { name: 'a 200 with a numeric result', status: 200, body: { result: 3 } },
    { name: 'an error code the client does not know', status: 418, body: { error: { code: 'TEAPOT' } } },
    { name: 'an error body on a 200', status: 200, body: { error: { code: 'DIVISION_BY_ZERO' } } },
  ])('treats $name as an unexpected response', async ({ status, body }) => {
    respondWith(status, body)

    expect(await calculate(someRequest)).toEqual({ ok: false, code: 'UNEXPECTED_RESPONSE' })
  })
})
