import { beforeEach, expect, test, vi } from 'vitest'
import type { Read, Reader } from '../src/check.ts'
import { loadDataset } from '../src/data.ts'
import { allow, recent } from '../src/rate-limit.ts'

// The network is the only thing replaced. Everything between the request and the reader is real.
const reader = vi.hoisted(() => vi.fn<Reader>())
vi.mock('../src/check.ts', async original => ({ ...(await original<typeof import('../src/check.ts')>()), liveReader: reader }))
const live = vi.hoisted(() => ({ list: vi.fn() }))
vi.mock('next/cache', () => ({ unstable_cache: () => live.list }))
const { POST } = await import('../src/app/api/check/route.ts')

const W = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
let ip = 0
const post = (body: unknown, from = `10.0.0.${++ip}`) =>
  POST(new Request('http://localhost/api/check', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'x-forwarded-for': `${from}, 10.9.9.9` } }))
const zeros: Reader = async (_id, calls) => calls.map((): Read => ({ status: 'success', result: 0n }))

beforeEach(() => {
  reader.mockReset().mockImplementation(zeros)
  live.list.mockReset().mockResolvedValue({})
})

test('allows 60 requests a minute per key, then refuses until the minute has passed', () => {
  const first = Array.from({ length: 61 }, () => allow('a', 1_000))
  expect(first.filter(Boolean)).toHaveLength(60)
  expect(first[60]).toBe(false)
  expect(allow('b', 1_000)).toBe(true)
  expect(allow('a', 60_999)).toBe(false)
  expect(allow('a', 61_000)).toBe(true)
})

test('a key can have a lower limit', () => {
  expect([1, 2, 3].map(() => allow('low', 1_000, 2))).toEqual([true, true, false])
})

test('forgets keys that have been quiet for a minute', () => {
  for (let i = 0; i < 100; i++) allow(`quiet-${i}`, 1_000_000)
  allow('new', 2_000_000)
  expect([...recent.keys()]).toEqual(['new'])
})

test.each([
  ['broken JSON', '{'],
  ['null', null],
  ['a missing wallet', { chainId: 1 }],
  ['a wallet that is not text', { wallet: 5, chainId: 1 }],
  ['a mistyped wallet', { wallet: W.replace('37', '73'), chainId: 1 }],
  ['an unsupported chain', { wallet: W, chainId: 43114 }],
  ['a chain that is a property name', { wallet: W, chainId: 'toString' }],
])('%s is refused before anything is read', async (_label, body) => {
  const res = await post(body)
  expect(res.status).toBe(400)
  expect(await res.json()).toEqual({ error: expect.any(String) })
  expect(reader).not.toHaveBeenCalled()
})

test('checks only the requested chain', async () => {
  const res = await post({ wallet: W, chainId: 8453 })
  expect(res.status).toBe(200)
  expect(await res.json()).toEqual({ chainId: 8453, state: 'clear', incomplete: false, reads: expect.any(Number), backup: 0, exposures: [] })
  expect(reader.mock.calls.map(([id]) => id)).toEqual([8453])
})

test('a hack that was added after the build is checked too', async () => {
  const contract = '0x00000000000000000000000000000000000000AA'
  live.list.mockResolvedValue({ incidents: [...loadDataset().incidents, { slug: 'fresh', name: 'Fresh Hack', date: '2027-01-01', description: '', stolen: 1, sources: [], contracts: [{ chainId: 56, address: contract }] }] })
  reader.mockImplementation(async (_id, calls) => calls.map((c): Read => ({ status: 'success', result: c.args[1] === contract ? 1n : 0n })))
  const { state, exposures } = await (await post({ wallet: W, chainId: 56 })).json()
  expect(state).toBe('exposed')
  expect(new Set(exposures.map((e: { slug: string }) => e.slug))).toEqual(new Set(['fresh']))
})

// Nothing is approved by a contract that was hacked, so without this it would read as clear.
test('the address of a hacked contract is named as such, on every chain', async () => {
  const { slug, name, contracts: [{ address }] } = loadDataset().incidents.find(i => i.slug === 'pooltogether')!
  for (const chainId of [1, 8453]) expect(await (await post({ wallet: address.toLowerCase(), chainId })).json()).toMatchObject({ hack: { slug, name } })
  expect(await (await post({ wallet: W, chainId: 1 })).json()).not.toHaveProperty('hack')
})

test('a reader that throws gives unknown, not an error page and not clear', async () => {
  reader.mockRejectedValue(new Error('down'))
  const res = await post({ wallet: W, chainId: 1 })
  expect(res.status).toBe(200)
  expect(await res.json()).toMatchObject({ state: 'unknown' })
})

test('too many requests from one address get 429, and other addresses are not affected', async () => {
  for (let i = 0; i < 60; i++) await post({ wallet: W, chainId: 1 }, '10.1.1.1')
  const res = await post({ wallet: W, chainId: 1 }, '10.1.1.1')
  expect(res.status).toBe(429)
  expect(res.headers.get('retry-after')).toBe('60')
  expect((await post({ wallet: W, chainId: 1 }, '10.1.1.2')).status).toBe(200)
})
