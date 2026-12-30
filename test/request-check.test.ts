import { afterEach, expect, test, vi } from 'vitest'
import { requestCheck } from '../src/app/request-check.ts'

const W = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
const signal = new AbortController().signal
const unknown = { chainId: 1, state: 'unknown', incomplete: true, reads: 0, backup: 0, exposures: [] }

afterEach(() => vi.unstubAllGlobals())

test.each([
  ['our API fails with 500', async () => new Response('oops', { status: 500 })],
  ['the answer is not JSON', async () => new Response('<html>')],
  ['there is no network', async () => Promise.reject(new TypeError('Failed to fetch'))],
])('when %s the chain is unknown, never clear', async (_label, fetch) => {
  vi.stubGlobal('fetch', fetch)
  expect(await requestCheck(W, 1, signal)).toEqual(unknown)
})

// Then the chain is fine, and waiting helps. The page says so instead of blaming the chain.
test('too many checks from one network is unknown too, and says why', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ error: 'x' }, { status: 429 }))
  expect(await requestCheck(W, 1, signal)).toEqual({ ...unknown, limited: true })
})

test('the wallet goes in the body, never in the URL', async () => {
  const clear = { chainId: 1, state: 'clear', incomplete: false, reads: 5, backup: 0, exposures: [] }
  const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json(clear))
  vi.stubGlobal('fetch', fetch)
  expect(await requestCheck(W, 1, signal)).toEqual(clear)
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe('/api/check')
  expect(JSON.parse(String(init?.body))).toEqual({ wallet: W, chainId: 1 })
})
