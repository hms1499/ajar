import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import own from '../data/own.json' with { type: 'json' }
import type { OwnHack } from '../src/data.ts'
import { hippius, LOCKED, setUpHippius, WRITTEN } from './hippius.ts'

// Replaced: Hippius, the database and the cache of Next.js, which here keeps nothing.
const world = vi.hoisted(() => ({ decisions: null as unknown }))
vi.mock('../src/db.ts', async original => ({ ...(await original<object>()), withDb: async () => { if (!world.decisions) throw new Error('database down'); return world.decisions } }))
vi.mock('next/cache', () => ({ unstable_cache: (read: (...args: unknown[]) => Promise<unknown>) => read, revalidateTag: () => {} }))
const { hasRecord, lockOf, locks, readRecord, recordUrl, writeRecord } = await import('../src/record.ts')
const { liveDataset, recordOf } = await import('../src/live.ts')
const { default: Page } = await import('../src/app/hacks/[slug]/page.tsx')
const { GET } = await import('../src/app/api/record/[slug]/route.ts')

const [velo] = own.incidents
const hack = (slug: string, o = {}): OwnHack => ({
  incident: { slug, name: 'Foo Hack', date: '2026-12-28', checked: '2026-12-29', description: 'What happened.', stolen: 1, sources: [], contracts: [{ chainId: 56, address: `0x${'1'.repeat(40)}` }], ...o },
  tokens: [], nfts: [],
})

let store: ReturnType<typeof hippius>
beforeEach(() => {
  store = hippius()
  world.decisions = null
  setUpHippius()
  vi.stubEnv('DATABASE_URL', 'postgres://somewhere')
  vi.stubGlobal('fetch', store.fetch)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('writes one file for each hack we proved, also for those of the build', async () => {
  await writeRecord({ approved: [hack('foo')], hidden: [] })
  expect([...store.files.keys()].sort()).toEqual(['hacks/foo.json', `hacks/${velo.slug}.json`])
  expect(store.read('foo')).toEqual({ state: 'published', hack: hack('foo') })
})

test('writes nothing again when nothing changed, because every version stays for a year', async () => {
  const decisions = { approved: [hack('foo')], hidden: [] }
  await writeRecord(decisions)
  await writeRecord(decisions)
  expect(store.writes()).toBe(2)
})

test('a hack that changed gets a new version, and only that one', async () => {
  await writeRecord({ approved: [hack('foo')], hidden: [] })
  await writeRecord({ approved: [hack('foo', { description: 'More happened.' })], hidden: [] })
  expect(store.files.get('hacks/foo.json')).toHaveLength(2)
  expect(store.writes()).toBe(3)
})

test('a hack that was taken off is marked as removed, and one that never was published is not named', async () => {
  await writeRecord({ approved: [hack('foo')], hidden: [] })
  await writeRecord({ approved: [], hidden: ['foo', 'rejected', velo.slug] })
  expect(store.read('foo').state).toBe('removed')
  expect(store.read(velo.slug).state).toBe('removed')
  expect(store.files.has('hacks/rejected.json')).toBe(false)
  expect(await readRecord()).toEqual({ approved: [], hidden: expect.arrayContaining(['foo', velo.slug]) })
  await writeRecord({ approved: [hack('foo')], hidden: [velo.slug] })
  expect((await readRecord()).approved).toEqual([hack('foo')])
})

test('a refusal is an error, and a listing that is not one never looks like an empty record', async () => {
  store.down = true
  await expect(readRecord()).rejects.toThrow('400')
  await expect(writeRecord({ approved: [], hidden: [] })).rejects.toThrow('400')
  vi.stubGlobal('fetch', async () => new Response('<html>Welcome</html>'))
  await expect(readRecord()).rejects.toThrow('listing')
})

test('an error names the reason that Hippius gives', async () => {
  vi.stubGlobal('fetch', async () => new Response('<Error><Code>UploadNotPermitted</Code><Message>storage quota or payment required</Message></Error>', { status: 402 }))
  await expect(readRecord()).rejects.toThrow('402 UploadNotPermitted')
})

test('without its settings there is no record', async () => {
  vi.stubEnv('HIPPIUS_SECRET_ACCESS_KEY', '')
  expect(hasRecord()).toBe(false)
  expect(await recordOf('foo')).toBeNull()
  await expect(readRecord()).rejects.toThrow('not set up')
})

test('the site has the hacks of the record while the database is down', async () => {
  await writeRecord({ approved: [hack('foo')], hidden: [] })
  expect((await liveDataset()).incidents.map(i => i.slug)).toEqual(expect.arrayContaining(['foo', velo.slug]))
  await writeRecord({ approved: [], hidden: ['foo', velo.slug] })
  const slugs = (await liveDataset()).incidents.map(i => i.slug)
  expect(slugs).not.toContain('foo')
  expect(slugs).not.toContain(velo.slug)
})

test('with both down, the site keeps what it last read', async () => {
  world.decisions = { approved: [hack('foo')], hidden: [] }
  await liveDataset()
  world.decisions = null
  store.down = true
  expect((await liveDataset()).incidents.map(i => i.slug)).toContain('foo')
})

test('says when a hack was written and until when it is locked', async () => {
  await writeRecord({ approved: [], hidden: [] })
  expect(await lockOf(velo.slug)).toEqual({ writtenAt: WRITTEN, lockedUntil: LOCKED })
  expect(await locks()).toEqual([{ writtenAt: WRITTEN, lockedUntil: LOCKED }])
  expect(await recordOf(velo.slug)).toEqual({ writtenAt: WRITTEN, lockedUntil: LOCKED })
  expect(await recordOf('nothing')).toBeNull()
})

test('never calls a file locked when Hippius does not say so', async () => {
  vi.stubGlobal('fetch', async () => new Response(null, { headers: { 'last-modified': new Date(WRITTEN).toUTCString() } }))
  await expect(lockOf('foo')).rejects.toThrow('not locked')
})

test('the link goes to Hippius itself, for five minutes, and does not carry the secret', async () => {
  const url = new URL(await recordUrl('foo'))
  expect(url.origin + url.pathname).toBe('https://s3.hippius.com/record/hacks/foo.json')
  expect(url.searchParams.get('X-Amz-Expires')).toBe('300')
  expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/)
  expect(url.href).not.toContain('hidden')
})

const open = (slug: string) => GET(new Request('http://localhost'), { params: Promise.resolve({ slug }) })
test('the link of the page leads there, and only to a file of a hack', async () => {
  world.decisions = { approved: [hack('foo')], hidden: [] }
  const res = await open('foo')
  expect(res.status).toBe(307)
  expect(res.headers.get('location')).toMatch('https://s3.hippius.com/record/hacks/foo.json?')
  const others = await Promise.all(['../secret', 'a/b', 'Foo', '', 'no-such-hack', 'pooltogether'].map(open))
  expect(others.map(r => r.status)).toEqual(Array(6).fill(404))
  vi.stubEnv('HIPPIUS_BUCKET', '')
  expect((await open('foo')).status).toBe(404)
})

const page = async (slug: string) => renderToStaticMarkup(await Page({ params: Promise.resolve({ slug }) })).replace(/<!-- -->/g, '')
test('the page of a hack we proved says since when it is on the record, and links to it', async () => {
  expect(await page(velo.slug)).not.toContain('locked')
  await writeRecord({ approved: [], hidden: [] })
  const html = await page(velo.slug)
  expect(html).toContain('30 Dec 2026, 10:00 UTC')
  expect(html).toContain('30 Dec 2027')
  expect(html).toContain(`href="/api/record/${velo.slug}"`)
  expect(await page('sifi')).not.toContain('/api/record/')
  expect(await page('sifi')).toContain('does not read other chains yet, such as Avalanche')
})
