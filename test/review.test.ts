import { type Address, type Hex } from 'viem'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import type { Db } from '../src/db.ts'
import type { Evidence } from '../src/detect/prove.ts'
import { testDb } from './db.ts'
import { BUCKET, hippius, setUpHippius } from './hippius.ts'

// Replaced: the chain, prices and Telegram. The proof itself is tested in prove.test.ts.
const world = vi.hoisted(() => ({ db: null as unknown, prove: vi.fn(), prices: vi.fn(), refresh: vi.fn(), listed: [] as string[] }))
vi.mock('../src/db.ts', async original => ({ ...(await original<object>()), withDb: (work: (db: unknown) => unknown) => work(world.db) }))
vi.mock('../src/detect/prove.ts', async original => ({ ...(await original<object>()), prove: world.prove }))
vi.mock('../src/detect/proposal.ts', async original => ({ ...(await original<object>()), prices: world.prices }))
vi.mock('../src/live.ts', () => ({
  refreshOwnHacks: world.refresh,
  liveDataset: async () => ({ sourceCommit: '', listDate: '', skipped: [], tokens: [], nfts: [], incidents: [{ slug: 'known', name: 'Known', date: '', description: '', stolen: 1, sources: [], contracts: world.listed.map(address => ({ chainId: 56, address })) }] }),
}))
const { propose } = await import('../src/alerts/review.ts')
const { ownerDecisions } = await import('../src/detect/proposal.ts')
const { handle } = await import('../src/alerts/bot.ts')

const at = (n: number) => `0x${String(n).padStart(40, '0')}` as Address
const tx = `0x${'ab'.repeat(32)}` as Hex
const OWNER = 7
const evidence = (o: Partial<Evidence> = {}): Evidence => ({
  date: '2026-12-26', wallets: 40, transactions: [{ chainId: 56, hash: tx }],
  contracts: [{ chainId: 56, address: at(1), wallets: 40 }, { chainId: 56, address: at(2), wallets: 5 }],
  tokens: [{ chainId: 56, address: at(11), symbol: 'FOO', decimals: 0, nft: false, wallets: 40, amount: '2000000' }], ...o,
})
const result = (o: object = {}, contracts = [{ chain: 'bnb', address: at(1), source_marker: '' }]) =>
  JSON.stringify({ id: 't', status: 'completed', citations: null, output: { is_approval_incident: true, protocol: 'Foo Swap', contracts, attacker_addresses: [], summary: 'See https://evil.example now, or @evil. Drained.', ...o } })

let db: Db
type Sent = { method: string; chat_id?: string; text: string; reply_markup?: { inline_keyboard: { text: string; url?: string; callback_data?: string }[][] } }
let sent: Sent[]
let fail: (method: string) => Response | null
beforeAll(async () => { world.db = db = await testDb() })
beforeEach(async () => {
  await db.query('truncate leads, posts, proposals, subscriptions, alerts restart identity')
  await lead()
  world.prove.mockReset().mockResolvedValue(evidence())
  world.prices.mockReset().mockResolvedValue(new Map([[`56:${at(11)}`, 0.5]]))
  world.refresh.mockReset()
  world.listed = []
  sent = []
  fail = () => null
  vi.unstubAllEnvs()
  vi.stubEnv('TELEGRAM_BOT_TOKEN', '1:token')
  vi.stubEnv('TELEGRAM_OWNER_ID', String(OWNER))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const method = url.split('/').at(-1)!
    const failed = fail(method)
    if (failed) return failed
    sent.push({ method, ...JSON.parse(String(init.body)) })
    return Response.json({ ok: true, result: {} })
  })
})

async function lead(text = result()) {
  const { rows: [l] } = await db.query(`insert into leads (key, report, task_id, started_at, collected_at, result) values ('fooswap', 'report', 't', now(), now(), $1) returning id`, [text])
  await db.query(`insert into posts (id, author, text, likes, posted_at, query, lead_id) values ($1, 'FooSwap', $2, 1, now(), 'accounts', $3)`, [String(100 + Number(l.id)), `see ${tx}`, l.id])
  return Number(l.id)
}
const errors: string[] = []
async function run(until = Infinity) {
  errors.length = 0
  await propose(db, async (part, work) => { try { await work() } catch (e) { errors.push(`${part}: ${(e as Error).message}`) } }, until)
  return sent.splice(0)
}
const buttons = (m: Sent) => (m.reply_markup?.inline_keyboard ?? []).flat().map(b => b.callback_data ?? b.text)
const press = async (data: string, from = OWNER) => {
  await handle({ callback_query: { id: 'q', from: { id: from }, data, message: { message_id: 5, chat: { id: from, type: 'private' } } } })
  return sent.splice(0)
}
const say = async (text: string, id = OWNER) => {
  await handle({ message: { chat: { id, type: 'private' }, text } })
  return sent.splice(0)
}
const slugs = async () => (await ownerDecisions(db)).approved.map(h => h.incident.slug)

test('a proven hack goes to the owner once, with its numbers and two decisions', async () => {
  const [message, ...more] = await run()
  expect(more).toEqual([])
  expect(message.chat_id).toBe(String(OWNER))
  for (const part of ['Foo Swap Hack', 'BNB Chain', '26 Dec 2026', '$1M', `${at(1)}, BNB Chain: 40 wallets`, `${at(2)}, BNB Chain: 5 wallets`, 'FOO 0x0000…0011: 2,000,000 from 40 wallets', 'Drained.']) expect(message.text).toContain(part)
  expect(message.text).not.toMatch(/https|evil\.example|@/)
  expect(buttons(message)).toEqual(['Transaction', 'Post', '0x0000…0001', '0x0000…0002', 'approve:1', 'reject:1'])
  expect(message.text).not.toMatch('No token here')
  expect(await run()).toEqual([])
  expect(await slugs()).toEqual([])
})

test('passes the transactions of the posts to the proof', async () => {
  await run()
  expect(world.prove.mock.calls[0][1]).toEqual([tx])
})

test('approving puts it on the site, and it can be taken off and put back', async () => {
  await run()
  const [edit, toast] = await press('approve:1')
  expect(edit).toMatchObject({ method: 'editMessageText', message_id: 5, text: expect.stringMatching(/Foo Swap Hack.*On the site/s) })
  expect(buttons(edit)).toEqual(['Open the page', 'remove:1'])
  expect(edit.reply_markup!.inline_keyboard[0][0].url).toBe('https://ajar-five.vercel.app/incidents/fooswap-2026-12-26-1')
  expect(toast.method).toBe('answerCallbackQuery')
  expect(world.refresh).toHaveBeenCalledOnce()
  expect(await slugs()).toEqual(['fooswap-2026-12-26-1'])
  const [removed] = await press('remove:1')
  expect(removed.text).toMatch('Not on the site')
  expect(buttons(removed)).toEqual(['approve:1'])
  expect(world.refresh).toHaveBeenCalledTimes(2)
  expect(await slugs()).toEqual([])
  await press('approve:1')
  expect(await slugs()).toHaveLength(1)
})

const withHippius = () => {
  const store = hippius()
  const telegram = globalThis.fetch
  setUpHippius()
  vi.stubGlobal('fetch', (input: Request | string, init?: RequestInit) => (input instanceof Request && input.url.startsWith(BUCKET) ? store.fetch(input) : telegram(input, init)))
  return store
}

test('each decision goes on the locked record, and then the page is read again', async () => {
  const store = withHippius()
  await run()
  await press('approve:1')
  expect(store.read('fooswap-2026-12-26-1')).toMatchObject({ state: 'published', hack: { incident: { name: 'Foo Swap Hack' } } })
  expect(world.refresh).toHaveBeenCalledTimes(2)
  await press('remove:1')
  expect(store.read('fooswap-2026-12-26-1').state).toBe('removed')
})

test('the record never has a wallet or the text of a post', async () => {
  const store = withHippius()
  await run()
  await press('approve:1')
  const written = store.files.get('hacks/fooswap-2026-12-26-1.json')!.join()
  expect(written).not.toMatch(/see 0x|Drained|report|wallets"/)
  expect(Object.keys(JSON.parse(written).hack)).toEqual(['nfts', 'tokens', 'incident'])
})

test('Hippius being down does not stop a decision', async () => {
  withHippius().down = true
  await run()
  const [edit, toast] = await press('approve:1')
  expect(edit.text).toMatch('On the site')
  expect(toast.text).toBe('This hack is approved.')
  expect(await slugs()).toHaveLength(1)
})

test('two taps give one result, also when Telegram says that nothing changed', async () => {
  await run()
  await press('approve:1')
  fail = method => (method === 'editMessageText' ? Response.json({ ok: false, description: 'Bad Request: message is not modified' }, { status: 400 }) : null)
  const answers = await press('approve:1')
  expect(answers.map(a => a.method)).toEqual(['answerCallbackQuery'])
  expect(await slugs()).toHaveLength(1)
})

test.each([['a stranger', 'approve:1', 8], ['an unknown decision', 'delete:1', OWNER], ['an unknown lead', 'approve:99', OWNER], ['nonsense', 'approve:1; drop table leads', OWNER]])('%s changes nothing', async (_label, data, from) => {
  await run()
  await press(data, from)
  expect(await slugs()).toEqual([])
  expect(world.refresh).not.toHaveBeenCalled()
})

test('nobody is the owner while no id is set', async () => {
  await run()
  vi.stubEnv('TELEGRAM_OWNER_ID', '')
  await press('approve:1', 0)
  await press('approve:1')
  expect(await slugs()).toEqual([])
  await lead()
  expect(await run()).toEqual([])
  vi.stubEnv('TELEGRAM_OWNER_ID', String(OWNER))
  expect(await run()).toHaveLength(1)
})

test('without proof the owner is told how to help, and cannot approve', async () => {
  world.prove.mockResolvedValue(null)
  const [message] = await run()
  expect(message.text).toMatch(/Not proven.*Foo Swap/s)
  expect(message.text).toContain(at(1))
  expect(message.text).toContain('/proof 1 0x')
  expect(buttons(message)).toEqual(['Post', '0x0000…0001'])
  await press('approve:1')
  expect(await slugs()).toEqual([])
})

test('a transaction from the owner can prove it later', async () => {
  world.prove.mockResolvedValue(null)
  await run()
  const other = `0x${'cd'.repeat(32)}`
  expect((await say(`/proof 1 ${other}`))[0].text).toMatch('Not proven')
  world.prove.mockResolvedValue(evidence())
  const [message] = await say(`/proof 1 https://bscscan.com/tx/${other}`)
  expect(world.prove.mock.calls.at(-1)![1]).toEqual([other, tx])
  expect(buttons(message)).toContain('approve:1')
  await press('approve:1')
  expect(await slugs()).toHaveLength(1)
})

test('while a hack is on the site, new proof has to wait until it is removed', async () => {
  await run()
  await press('approve:1')
  world.prove.mockClear()
  expect((await say(`/proof 1 ${tx}`)).map(m => m.text)).toEqual([expect.stringContaining('Remove it first')])
  expect(world.prove).not.toHaveBeenCalled()
  expect(await slugs()).toHaveLength(1)
  await press('remove:1')
  expect(buttons((await say(`/proof 1 ${tx}`))[0])).toContain('approve:1')
})

test.each([['/proof', OWNER, 'Send it like this'], ['/proof 1 0x12', OWNER, 'Send it like this'], [`/proof 99 ${tx}`, OWNER, 'no lead 99'], [`/proof 1 ${tx}`, 8, 'Send me a wallet address']])('answers %j from %i without reading the chain', async (text, from, reply) => {
  const [message] = await say(text, from)
  expect(message.text).toMatch(reply)
  expect(world.prove).not.toHaveBeenCalled()
})

test('a contract that moves tokens for everyone is never proven, and the owner is told', async () => {
  const router = '0x10ED43C718714eb63d5aA57B78B54704E256024E'
  const id = await lead(result({}, [{ chain: 'bnb', address: router, source_marker: '' }, { chain: 'bnb', address: at(1), source_marker: '' }]))
  await db.query('delete from posts where lead_id = 1')
  await db.query('delete from leads where id = 1')
  world.prove.mockResolvedValue(evidence({ contracts: [{ chainId: 56, address: at(1), wallets: 40 }] }))
  const [message] = await run()
  expect(world.prove.mock.calls[0][0]).toEqual([{ chainId: 56, address: at(1) }])
  expect(message.text).toMatch(new RegExp(`Left out:\\n${router}.*many people`))
  expect(buttons(message)).toContain(`approve:${id}`)
  await lead(result({}, [{ chain: 'bnb', address: router, source_marker: '' }]))
  world.prove.mockClear()
  expect((await run())[0].text).toMatch(/Not proven.*many people/s)
  expect(world.prove).not.toHaveBeenCalled()
})

test('warns when no token has a known price, because fake tokens look like that', async () => {
  world.prices.mockResolvedValue(new Map())
  const [message] = await run()
  expect(message.text).toMatch('No token here has a known price')
  expect(message.text).toMatch('amount unknown')
})

test('says nothing about what is known, not an approval hack, or without a contract', async () => {
  world.listed = [at(1)]
  await lead(result({ is_approval_incident: false }))
  await lead(result({}, []))
  await lead(JSON.stringify({ id: 't', status: 'failed', output: null, citations: null }))
  expect(await run()).toEqual([])
  expect(errors).toEqual([])
  expect(world.prove).not.toHaveBeenCalled()
  world.listed = []
  expect(await run()).toEqual([])
})

test('contracts that are already listed are not proven again, and are named', async () => {
  await db.query('update leads set result = $1', [result({}, [1, 2, 3].map(n => ({ chain: 'bnb', address: at(n), source_marker: '' })))])
  world.listed = [at(2)]
  world.prove.mockResolvedValue(evidence({ contracts: [{ chainId: 56, address: at(1), wallets: 40 }] }))
  const [message] = await run()
  expect(world.prove.mock.calls[0][0]).toEqual([{ chainId: 56, address: at(1) }, { chainId: 56, address: at(3) }])
  expect(message.text).toMatch(new RegExp(`${at(2)}, BNB Chain: already on the list`))
  expect(message.text).toMatch(new RegExp(`${at(3)}, BNB Chain: fewer than three wallets`))
})

test('does not start a proof without time to finish it, and says how many wait', async () => {
  await lead()
  expect(await run(Date.now() + 60_000)).toEqual([])
  expect(errors).toEqual([expect.stringMatching('2 leads')])
  expect(world.prove).not.toHaveBeenCalled()
  expect(await run()).toHaveLength(2)
})

test('a very long list of contracts still fits in a message', async () => {
  const many = Array.from({ length: 68 }, (_, i) => ({ chainId: 56 as const, address: at(i + 100), wallets: 9 }))
  world.prove.mockResolvedValue(evidence({ contracts: many }))
  const [message] = await run()
  expect(message.text.length).toBeLessThan(4096)
  expect(message.text).toMatch('and 58 more')
})

test('a chain that refuses, or a message that fails, is tried again by the next run', async () => {
  world.prove.mockRejectedValueOnce(new Error('Subnet 19 did not answer'))
  expect(await run()).toEqual([])
  expect(errors).toEqual([expect.stringMatching('lead 1.*Subnet 19')])
  fail = () => Response.json({ ok: false, description: 'x' }, { status: 500 })
  expect(await run()).toEqual([])
  expect(errors).toHaveLength(1)
  fail = () => null
  expect(await run()).toHaveLength(1)
})

test('/id tells anyone their own number', async () => {
  expect((await say('/id', 8))[0].text).toBe('Your chat id is 8.')
})
