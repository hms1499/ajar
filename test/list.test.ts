import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fetchList } from '../src/list.ts'
import { COMMIT, exploit, github, HACKED } from './source.ts'

beforeEach(() => {
  vi.stubGlobal('setTimeout', (work: () => void) => setImmediate(work)) // no test waits a second for the second try
})
afterEach(() => vi.unstubAllGlobals())
const serve = (...args: Parameters<typeof github>) => vi.stubGlobal('fetch', github(...args))

test('reads every hack at the newest commit, with the date of that commit', async () => {
  serve({ x: exploit() })
  expect(await fetchList()).toEqual({
    sourceCommit: COMMIT,
    listDate: '2026-12-27',
    incidents: [{ slug: 'x', name: 'X Hack', date: '2026-12-26', description: 'What happened.', stolen: 1.5, sources: [], contracts: [{ chainId: 1, address: HACKED }] }],
    skipped: [],
  })
})

test('refuses a list that lost a hack we already know', async () => {
  serve({ x: exploit() })
  await expect(fetchList(['x', 'gone'])).rejects.toThrow('gone')
})

test('a hack marked fixed is not lost', async () => {
  serve({ x: exploit({ fixed: true }), y: exploit() })
  expect((await fetchList(['x', 'y'])).incidents.map(i => i.slug)).toEqual(['y'])
})

test.each([
  ['no name', { name: '' }],
  ['a date that is not a date', { date: 'yesterday' }],
  ['a date that does not exist', { date: '2026-13-45' }],
  ['an amount that is text', { amount: '5' }],
  ['no addresses', { addresses: undefined }],
  ['a broken address', { addresses: [{ chainId: 1, address: '0x123' }] }],
  ['a description that is not text', { description: { html: 'x' } }],
  ['sources that are not a list', { metaArticleUrls: 'https://x.com' }],
])('refuses the whole list when an entry has %s', async (_label, broken) => {
  serve({ good: exploit(), bad: exploit(broken) })
  await expect(fetchList()).rejects.toThrow('bad')
})

test.each([
  ['a path', ['../../../other/repo']],
  ['something that is not text', [5]],
])('refuses an index that holds %s', async (_label, index) => {
  serve({ x: exploit() }, { index })
  await expect(fetchList()).rejects.toThrow('index')
})

test('refuses an index that is not a list', async () => {
  serve({ x: exploit() }, { index: { x: 1 } })
  await expect(fetchList()).rejects.toThrow('index')
})

test('refuses a list with a file that cannot be read', async () => {
  serve({ x: exploit() }, { index: ['x', 'missing'] })
  await expect(fetchList()).rejects.toThrow('404')
})

test('refuses a commit feed it cannot read', async () => {
  vi.stubGlobal('fetch', async () => new Response('<html>Try again later</html>'))
  await expect(fetchList()).rejects.toThrow('newest commit')
})

const cut = () => new Response(new ReadableStream({ start: body => body.error(new Error('cut off')) }))
test.each([
  ['cannot connect', () => { throw new TypeError('fetch failed') }],
  ['gets a 503', () => new Response('', { status: 503 })],
  ['is cut off halfway', cut],
])('one request that %s does not stop the update', async (_label, broken) => {
  const works = github({ x: exploit(), y: exploit() })
  const asked: string[] = []
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    return asked.filter(u => u === url).length === 1 ? broken() : works(url)
  })
  expect((await fetchList()).incidents.map(i => i.slug)).toEqual(['x', 'y'])
  expect(asked).toHaveLength(8) // the feed, the index and two files, each twice
})

test('gives up after the second try, so the scheduler gets its answer in time', async () => {
  const down = vi.fn(async () => new Response('', { status: 503 }))
  vi.stubGlobal('fetch', down)
  await expect(fetchList()).rejects.toThrow('503')
  expect(down).toHaveBeenCalledTimes(2)
})
