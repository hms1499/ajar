import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { QUERIES, searchPosts } from '../src/detect/desearch.ts'

const tweet = (o = {}) => ({ id: '1', text: 'post', like_count: 7, created_at: 'Tue Apr 23 12:07:41 +0000 2024', user: { username: 'FooSwap' }, is_retweet: false, ...o })
const page = (posts: unknown, cost = 0.0015, next?: string) => () =>
  Response.json(posts, { headers: { 'x-desearch-cost-usd': String(cost), ...(next && { 'x-desearch-next-cursor': next }) } })
const refusal = () => new Response('{"detail":"X search is at capacity","retry_after_seconds":2}', { status: 429 })

const network = vi.fn()
const sent = (call: number) => Object.fromEntries(new URL(network.mock.calls[call][0]).searchParams)
// The client waits between calls, so the clock is moved forward until it is done.
async function search(...answers: (() => Response)[]) {
  for (const answer of answers) network.mockImplementationOnce(async () => answer())
  const result = searchPosts('keywords', '2026-12-28').then(value => ({ value }), error => ({ error: error as Error }))
  await vi.runAllTimersAsync()
  const done = await result
  if ('error' in done) throw done.error
  return done.value
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('DESEARCH_API_KEY', 'key')
  network.mockReset()
  vi.stubGlobal('fetch', network)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('reads every page and adds up the cost', async () => {
  const result = await search(page([tweet()], 0.003, 'c2'), page([tweet({ id: '2' })], 0.0015))
  expect(result).toMatchObject({ pages: 2, refused: 0, truncated: false })
  expect(result.cost).toBeCloseTo(0.0045)
  expect(result.posts.map(p => p.id)).toEqual(['1', '2'])
  expect(sent(0)).toEqual({ query: QUERIES.keywords.query, min_likes: '5', sort: 'Latest', start_date: '2026-12-28' })
  expect(sent(1)).toEqual({ ...sent(0), cursor: 'c2' })
})

test('stops after 3 pages and says so', async () => {
  const result = await search(page([tweet()], 0.003, 'a'), page([], 0.003, 'b'), page([tweet({ id: '3' })], 0.003, 'c'))
  expect(result).toMatchObject({ pages: 3, truncated: true })
  expect(network).toHaveBeenCalledTimes(3)
})

test('waits and tries again when refused', async () => {
  expect(await search(refusal, page([tweet()]))).toMatchObject({ refused: 1, pages: 1 })
  expect(sent(1)).toEqual(sent(0))
})

test('gives up after 6 refusals', async () => {
  await expect(search(...Array(6).fill(refusal))).rejects.toThrow('429')
  expect(network).toHaveBeenCalledTimes(6)
})

test.each([['an object', { detail: 'odd' }], ['posts without the fields we need', [{ id: '1' }]]])('an answer that is %s is an error, not "no news"', async (_label, body) => {
  await expect(search(page(body))).rejects.toThrow('unexpected')
})

test('a missing key is an error before any call', async () => {
  vi.stubEnv('DESEARCH_API_KEY', '')
  await expect(search()).rejects.toThrow('DESEARCH_API_KEY is not set.')
  expect(network).not.toHaveBeenCalled()
})

test('drops retweets, joins the quoted post and removes a character the database refuses', async () => {
  const { posts } = await search(page([tweet({ text: 'po\0st', quote: { text: 'quote' } }), tweet({ id: '2', is_retweet: true })]))
  expect(posts).toEqual([{ id: '1', author: 'FooSwap', text: 'post\nquote', likes: 7, postedAt: '2024-04-23T12:07:41.000Z' }])
})

test.each(Object.entries(QUERIES))('the query %s fits the limit of X, with its date', (_name, { query }) => {
  expect(`(${query}) since:2026-12-29`.length).toBeLessThanOrEqual(512)
})
