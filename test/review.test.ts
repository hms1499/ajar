import { type Address, type Hex } from 'viem'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import type { Db } from '../src/db.ts'
import type { Evidence } from '../src/detect/prove.ts'
import { testDb } from './db.ts'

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
const { approvedHacks } = await import('../src/detect/proposal.ts')
const { handle } = await import('../src/alerts/bot.ts')

const at = (n: number) => `0x${String(n).padStart(40, '0')}` as Address
const tx = `0x${'ab'.repeat(32)}` as Hex
const OWNER = 7
const evidence = (o: Partial<Evidence> = {}): Evidence => ({
  chainId: 56, date: '2026-12-26', wallets: 40, transactions: [tx],
  contracts: [{ address: at(1), wallets: 40, sensitive: false }, { address: at(2), wallets: 5, sensitive: false }],
  tokens: [{ address: at(11), symbol: 'FOO', decimals: 0, nft: false, wallets: 40, amount: '2000000' }], ...o,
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
  world.prices.mockReset().mockResolvedValue(new Map([[at(11), 0.5]]))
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
async function run() {
  errors.length = 0
  await propose(db, async (part, work) => { try { await work() } catch (e) { errors.push(`${part}: ${(e as Error).message}`) } })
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
const slugs = async () => (await approvedHacks(db)).map(h => h.incident.slug)

test('a proven hack goes to the owner once, with its numbers and two decisions', async () => {
  const [message, ...more] = await run()
  expect(more).toEqual([])
  expect(message.chat_id).toBe(String(OWNER))
  for (const part of ['Foo Swap Hack', 'BNB Chain', '26 Dec 2026', '$1M', `${at(1)}: 40 wallets`, `${at(2)}: 5 wallets`, 'FOO: 40 wallets', 'Drained.']) expect(message.text).toContain(part)
  expect(message.text).not.toMatch(/https|evil\.example|@/)
  expect(buttons(message)).toEqual(['Transaction', 'Post', 'approve:1', 'reject:1'])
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
  expect(edit.reply_markup!.inline_keyboard[0][0].url).toBe('https://ajar-five.vercel.app/incidents/fooswap-2026-12-26')
  expect(toast.method).toBe('answerCallbackQuery')
  expect(world.refresh).toHaveBeenCalledOnce()
  expect(await slugs()).toEqual(['fooswap-2026-12-26'])
  const [removed] = await press('remove:1')
  expect(removed.text).toMatch('Not on the site')
  expect(buttons(removed)).toEqual(['approve:1'])
  expect(world.refresh).toHaveBeenCalledTimes(2)
  expect(await slugs()).toEqual([])
  await press('approve:1')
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
  expect(buttons(message)).toEqual(['Contract', 'Post'])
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

test('proof that is asked for again does not take an approved hack off the site', async () => {
  await run()
  await press('approve:1')
  world.prove.mockResolvedValue(null)
  await say(`/proof 1 ${tx}`)
  expect(await slugs()).toHaveLength(1)
})

test.each([['/proof', OWNER, 'Send it like this'], ['/proof 1 0x12', OWNER, 'Send it like this'], [`/proof 99 ${tx}`, OWNER, 'no lead 99'], [`/proof 1 ${tx}`, 8, 'Send me a wallet address']])('answers %j from %i without reading the chain', async (text, from, reply) => {
  const [message] = await say(text, from)
  expect(message.text).toMatch(reply)
  expect(world.prove).not.toHaveBeenCalled()
})

test('a contract that moves tokens for everyone comes with a warning and cannot be approved', async () => {
  world.prove.mockResolvedValue(evidence({ contracts: [{ address: at(1), wallets: 40, sensitive: true }] }))
  const [message] = await run()
  expect(message.text).toMatch('many people')
  expect(buttons(message)).toEqual(['Transaction', 'Post', 'reject:1'])
  await press('approve:1')
  expect(await slugs()).toEqual([])
  expect(buttons((await press('reject:1'))[0])).toEqual([])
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

test('leaves out the contracts that are already listed', async () => {
  world.listed = [at(2)]
  const [message] = await run()
  expect(message.text).toContain(at(1))
  expect(message.text).not.toContain(at(2))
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

test('an unknown amount says so', async () => {
  world.prices.mockResolvedValue(new Map())
  expect((await run())[0].text).toMatch('amount unknown')
})

test('/id tells anyone their own number', async () => {
  expect((await say('/id', 8))[0].text).toBe('Your chat id is 8.')
})
