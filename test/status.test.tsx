import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import type { Db } from '../src/db.ts'
import { testDb } from './db.ts'
import { BUCKET, hippius, setUpHippius } from './hippius.ts'

const world = vi.hoisted(() => ({ db: null as unknown, later: [] as (() => Promise<unknown>)[] }))
vi.mock('../src/db.ts', async original => ({ ...(await original<object>()), withDb: async (work: (db: unknown) => unknown) => { if (!world.db) throw new Error('down'); return work(world.db) } }))
vi.mock('next/server', () => ({ after: (work: () => Promise<unknown>) => world.later.push(work), connection: async () => {} }))
const { countReads, countReadsLater, probe, readHistory, readStatus, states } = await import('../src/status.ts')
const { default: Page } = await import('../src/app/status/page.tsx')

let db: Db
beforeAll(async () => { db = await testDb() })
beforeEach(async () => {
  world.db = db
  world.later.length = 0
  await db.query('truncate runs, alert_runs, leads, posts, proposals, chain_reads restart identity')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('fetch', async () => Response.json({ jsonrpc: '2.0', id: 1, result: '0x4914c44' }))
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const search = (o = {}) => ({ name: 'accounts', pages: 2, new: 5, refused: 1, error: null, ...o })
const run = (hoursAgo: number, o: { searches?: object[]; error?: string | null; finished?: boolean } = {}, table = 'runs') =>
  db.query(`insert into ${table} (hour, started_at, finished_at, error${table === 'runs' ? ', searches' : ''}) values (date_trunc('hour', now()) - $1 * interval '1 hour', now() - $1 * interval '1 hour', case when $2 then now() - $1 * interval '1 hour' end, $3${table === 'runs' ? ', $4' : ''})`,
    [hoursAgo, o.finished ?? true, o.error ?? null, ...(table === 'runs' ? [JSON.stringify(o.searches ?? [search()])] : [])])
const task = (status: string, seconds: number, hoursAgo = 1) => {
  const end = Date.now() - hoursAgo * 36e5
  return db.query(`insert into leads (key, report, task_id, started_at, collected_at, result) values ('k', 'r', 't', now(), now(), $1)`, [JSON.stringify({ id: 't', status, created_at: new Date(end - seconds * 1000), finished_at: new Date(end), note: 'a\0 "status":"completed"' })])
}

test('counts searches, pages, refusals and posts', async () => {
  await run(3, { searches: [search(), search({ pages: 1, new: 0, refused: 6, error: 'refused' })] })
  await run(1)
  const { desearch } = await readHistory(db)
  expect(desearch).toMatchObject({ calls: 13, refused: 8, posts: 10 }) // 5 pages and 8 refusals
  expect(Date.now() - Date.parse(desearch.lastGood!)).toBeLessThan(1.1 * 36e5)
})

test('a search that failed is not the last good one', async () => {
  await run(5)
  await run(1, { searches: [search({ error: 'refused' })] })
  const history = await readHistory(db)
  expect(Date.now() - Date.parse(history.desearch.lastGood!)).toBeGreaterThan(4.9 * 36e5)
  expect(states(await probe(), history).desearch).toBe('silent')
})

test('counts research, with its median time and its last answer', async () => {
  await task('completed', 100, 3)
  await task('completed', 300, 2)
  await db.query(`insert into leads (key, report, task_id, started_at) values ('k', 'r', 't', now()), ('k', 'r', null, null)`)
  const { harnyx } = await readHistory(db)
  expect(harnyx).toMatchObject({ asked: 3, completed: 2, medianSeconds: 200, lastOk: true })
  await task('failed', 400, 1)
  const later = await readHistory(db)
  expect(later.harnyx).toMatchObject({ asked: 4, completed: 2, medianSeconds: 200, lastOk: false })
  expect(states(await probe(), later).harnyx).toBe('silent')
})

test('counts what each source answered, and never the wallet', async () => {
  await countReads(db, [{ chainId: 1, reads: 100, backup: 0 }, { chainId: 56, reads: 50, backup: 50 }])
  await countReads(db, [{ chainId: 1, reads: 10, backup: 4 }])
  expect((await readHistory(db)).subnet19).toMatchObject({ checks: 3, reads: 160, backup: 54 })
  expect((await db.query('select * from chain_reads order by chain_id')).rows.map(r => Object.keys(r))[0]).toEqual(['day', 'chain_id', 'checks', 'reads', 'backup'])
})

test('good hours: the running hour is not counted, a missing hour is a bad one', async () => {
  await run(4)
  await run(3, { error: 'x' })
  await run(1)
  await run(0, { finished: false })
  expect((await readHistory(db)).jobs[0]).toMatchObject({ good: 2, due: 4 })
  await db.query('delete from runs')
  for (let h = 1; h <= 30; h++) await run(h)
  expect((await readHistory(db)).jobs[0]).toMatchObject({ good: 24, due: 24 })
  expect((await readHistory(db)).jobs[1]).toMatchObject({ good: 0, due: 0, lastGood: null })
})

test('the probe times each chain, and a chain that refuses has no block', async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.includes('bsc')) return Response.json({ error: { message: 'refused' } })
    if (url.includes('base')) throw new Error('down')
    return Response.json({ result: '0x10' })
  })
  const chains = await probe()
  expect(chains.map(c => [c.chainId, c.block, c.ms === null])).toEqual([[1, 16, false], [10, 16, false], [56, null, true], [137, 16, false], [8453, null, true], [42161, 16, false]])
  expect(states(chains, null).subnet19).toBe('partly')
})

test('without a database the state is unknown, never working', async () => {
  world.db = null
  const { history, chains, record } = await readStatus()
  expect(history).toBeNull()
  expect(states(chains, history, record)).toEqual({ subnet19: 'working', desearch: 'unknown', harnyx: 'unknown', hippius: 'unused' })
})

const page = async () => renderToStaticMarkup(await Page()).replace(/<!-- -->/g, '')
const forget = () => vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 3600_000 * Math.ceil(Math.random() * 1e6)) // past the 30 seconds a result is kept

const withHippius = () => {
  const store = hippius()
  const chain = globalThis.fetch
  setUpHippius()
  vi.stubGlobal('fetch', (input: Request | string, init?: RequestInit) => (input instanceof Request && input.url.startsWith(BUCKET) ? store.fetch(input) : chain(input, init)))
  return store
}

test('a record that cannot be read is never called working', async () => {
  withHippius().down = true
  const { history, chains, record } = await readStatus()
  expect(states(chains, history, record).hippius).toBe('silent')
})

test('the page says what works, with the numbers behind it', async () => {
  await run(1)
  await task('completed', 186)
  await countReads(db, [{ chainId: 1, reads: 1200, backup: 300 }])
  const store = withHippius()
  store.files.set('hacks/foo.json', ['{}'])
  const html = await page()
  expect(html).toContain('All four Bittensor subnets are working')
  for (const text of ['Hippius', '30 Dec 2026, 10:00 UTC', '30 Dec 2027', '76,631,108', '1,200', '75%', '3 min 6 s', '1 of 1']) expect(html).toContain(text)
  expect(html).not.toMatch(/NaN|undefined|null|text-hot|bg-hot/)
  expect(html).toMatch(/<a href="\/"[^>]*>Check a wallet/)
})

test('the page is plain about what does not work or could not be read', async () => {
  world.db = null
  forget()
  const html = await page()
  expect(html).toContain('1 of 4 Bittensor subnets is confirmed working')
  expect(html).toContain('Could not be read')
  expect(html).toContain('border-dashed')
  expect(html).not.toMatch(/NaN|undefined|null/)
})

test('a check on the web page is counted after its answer, and only when there is a database', async () => {
  countReadsLater({ chainId: 1, reads: 5, backup: 0 })
  expect(world.later).toHaveLength(0)
  vi.stubEnv('DATABASE_URL', 'postgres://somewhere')
  countReadsLater({ chainId: 1, reads: 5, backup: 0 })
  await world.later[0]()
  expect((await readHistory(db)).subnet19.reads).toBe(5)
  world.db = null
  await expect(world.later[0]()).resolves.toBeUndefined()
})
