import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { loadDataset, publicList } from '../src/data.ts'
import type { HackList } from '../src/list.ts'
import { exploit, github } from './source.ts'

// The cache belongs to Next.js, so it is replaced: `stored` is what it holds, and null means it is empty.
const cache = vi.hoisted(() => ({ stored: null as HackList | null, expire: vi.fn(), keys: [] as string[] }))
vi.mock('next/cache', () => ({
  unstable_cache: (read: () => Promise<HackList>, key: string[]) => { cache.keys.push(key.join()); return async () => cache.stored ?? read() },
  revalidateTag: cache.expire,
}))
const { liveDataset, withoutNftScan } = await import('../src/live.ts')
const { GET, POST } = await import('../src/app/api/refresh/route.ts')

const bundled = loadDataset()
const OLD: HackList = { sourceCommit: 'old', listDate: '2026-12-25', incidents: publicList.incidents, skipped: publicList.skipped }
const known = Object.fromEntries([...OLD.incidents.map(i => i.slug), ...OLD.skipped].map(slug => [slug, exploit()]))
const refresh = (authorization?: string) => GET(new Request('http://localhost/api/refresh', { headers: authorization ? { authorization } : {} }))

beforeEach(() => {
  cache.stored = OLD
  cache.expire.mockReset()
  vi.stubEnv('CRON_SECRET', 's3cret')
  vi.stubGlobal('setTimeout', (work: () => void) => setImmediate(work)) // no test waits a second for the second try
  vi.stubGlobal('fetch', github({ ...known, fresh: exploit({ name: 'Fresh Hack' }) }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test.each([['no secret', undefined], ['a wrong secret', 'Bearer nope'], ['the secret without Bearer', 's3cret']])('refuses a call with %s, and reads nothing', async (_label, header) => {
  const network = vi.fn()
  vi.stubGlobal('fetch', network)
  expect((await refresh(header)).status).toBe(401)
  expect(network).not.toHaveBeenCalled()
})

test.each([undefined, ''])('refuses everyone when the secret on the server is %j', async secret => {
  vi.stubEnv('CRON_SECRET', secret)
  expect((await refresh('Bearer undefined')).status).toBe(401)
  expect((await refresh('Bearer ')).status).toBe(401)
})

test('drops the old list when the source has a newer one, and names the hacks that need an NFT scan', async () => {
  const res = await refresh('Bearer s3cret')
  expect(res.status).toBe(200)
  expect(await res.json()).toEqual({ changed: true, listDate: '2026-12-27', hacks: OLD.incidents.length + OLD.skipped.length + 1, nftScanNeeded: ['fresh'] })
  expect(cache.expire).toHaveBeenCalledWith('hack-list', { expire: 0 })
})

test('answers POST like GET, because a scheduler may send either', async () => {
  const post = (authorization: string) => POST(new Request('http://localhost/api/refresh', { method: 'POST', headers: { authorization } }))
  expect((await post('Bearer nope')).status).toBe(401)
  expect(await (await post('Bearer s3cret')).json()).toMatchObject({ changed: true })
})

test('leaves the list alone when the source has not changed', async () => {
  cache.stored = null
  expect(await (await refresh('Bearer s3cret')).json()).toMatchObject({ changed: false })
  expect(cache.expire).not.toHaveBeenCalled()
})

test.each([
  ['cannot be reached', async () => { throw new Error('down') }],
  ['lost its hacks', github({ fresh: exploit() })],
])('keeps the old list and reports an error when the source %s', async (_label, source) => {
  vi.stubGlobal('fetch', source)
  const res = await refresh('Bearer s3cret')
  expect(res.status).toBe(502)
  expect(cache.expire).not.toHaveBeenCalled()
})

test('the site uses the stored list, with the tokens and NFT collections of this build', async () => {
  cache.stored = { ...OLD, listDate: '2027-01-01' }
  expect(await liveDataset()).toEqual({ ...bundled, sourceCommit: 'old', listDate: '2027-01-01' })
})

test('hacks we proved ourselves are on the site, and the public list is not expected to have them', async () => {
  const own = bundled.incidents.filter(i => i.checked)
  expect(own.length).toBeGreaterThan(0)
  expect((await liveDataset()).incidents).toEqual(expect.arrayContaining(own))
  expect((await refresh('Bearer s3cret')).status).toBe(200)
})

test('the site falls back to the list of this build when nothing is stored and the source is down', async () => {
  cache.stored = null
  vi.stubGlobal('fetch', async () => { throw new Error('down') })
  expect(await liveDataset()).toEqual(bundled)
})

test('only a new hack on Ethereum needs an NFT scan', async () => {
  const on = (slug: string, chainId: 1 | 56) => ({ ...bundled.incidents[0], slug, contracts: [{ chainId, address: bundled.incidents[0].contracts[0].address }] })
  expect(withoutNftScan([bundled.incidents[0], on('eth', 1), on('bnb', 56)]).map(i => i.slug)).toEqual(['eth'])
})

test('a list that was stored by a build with fewer chains is not used', () => expect(cache.keys).toContain('hack-list,1,10,56,137,8453,42161'))
