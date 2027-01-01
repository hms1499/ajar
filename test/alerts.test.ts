import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import type { Address } from 'viem'
import type { Call, Read, Reader } from '../src/check.ts'
import type { Dataset, Incident } from '../src/data.ts'
import type { Db } from '../src/db.ts'
import { testDb } from './db.ts'
import { hippius, setUpHippius } from './hippius.ts'

// Replaced: the chain and Telegram. The checks, the wording and the SQL are real.
const world = vi.hoisted(() => ({ reader: vi.fn(), db: null as unknown, data: null as unknown, later: [] as (() => Promise<unknown>)[] }))
vi.mock('../src/check.ts', async original => ({ ...(await original<object>()), liveReader: world.reader }))
vi.mock('../src/db.ts', async original => ({ ...(await original<object>()), withDb: (work: (db: unknown) => unknown) => work(world.db) }))
vi.mock('../src/live.ts', () => ({ liveDataset: async () => world.data }))
vi.mock('next/server', () => ({ after: (work: () => Promise<unknown>) => world.later.push(work) }))
const { checkAll, MAX_TOTAL } = await import('../src/alerts/subscriptions.ts')
const { handle } = await import('../src/alerts/bot.ts')
const { webhookSecret } = await import('../src/alerts/telegram.ts')
const { recent } = await import('../src/rate-limit.ts')
const { POST: webhook } = await import('../src/app/api/telegram/route.ts')
const { POST: hourly } = await import('../src/app/api/alerts/route.ts')

const W = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
const W2 = '0x00000000000000000000000000000000000000AA'
const address = (n: number) => `0x${String(n).padStart(40, '0')}` as Address
const wallet = (n: number) => address(1000 + n) // the small numbers are contracts and tokens
const hack = (slug: string, name: string, ...contracts: Incident['contracts']): Incident => ({ slug, name, date: '2026-12-26', description: '', stolen: 1, sources: [], contracts })
const OLD = { chainId: 56 as const, address: address(1) }
const NEW = { chainId: 1 as const, address: address(2) }
const TOKEN = { 56: address(56), 1: address(11), 10: address(110), 137: address(137), 8453: address(84), 42161: address(42) }
const base: Dataset = {
  sourceCommit: '', listDate: '2026-12-29', skipped: [], nfts: [],
  incidents: [hack('old', 'Old Hack', OLD), hack('b', 'Base Hack', { chainId: 8453, address: address(3) }), hack('a', 'Arbitrum Hack', { chainId: 42161, address: address(4) }), hack('e', 'Ether Hack', { chainId: 1, address: address(5) }), hack('p', 'Polygon Hack', { chainId: 137, address: address(6) }), hack('o', 'Optimism Hack', { chainId: 10, address: address(7) })],
  tokens: ([56, 1, 10, 137, 8453, 42161] as const).map(chainId => ({ chainId, address: TOKEN[chainId], symbol: `T${chainId}`, decimals: 0 })),
}
const withNew: Dataset = { ...base, incidents: [...base.incidents, hack('new', 'New Hack', NEW)] }

let db: Db
let sent: { chat_id: string; text: string; reply_markup?: { inline_keyboard: { text: string; url: string }[][] } }[]
let answer: (method: string, body: any) => Response
// What the chain says: approvals as `wallet>contract`, wallets that hold tokens, and chains that do not answer.
const chain = { approved: new Set<string>(), holds: new Set<string>(), down: new Set<number>() }
const approve = (wallet: string, contract: { address: string }) => chain.approved.add(`${wallet}>${contract.address}`)

beforeAll(async () => { world.db = db = await testDb() })
beforeEach(async () => {
  await db.query('truncate alert_runs, subscriptions, alerts')
  for (const set of Object.values(chain)) set.clear()
  recent.clear()
  world.later.length = 0
  world.data = base
  world.reader.mockReset().mockImplementation((async (id: number, calls: Call[]) => {
    if (chain.down.has(id)) throw new Error('down')
    return calls.map((c): Read => ({ status: 'success', result: BigInt(c.functionName === 'balanceOf' ? chain.holds.has(c.args[0]) : chain.approved.has(`${c.args[0]}>${c.args[1]}`)) }))
  }) as Reader)
  sent = []
  answer = () => Response.json({ ok: true, result: {} })
  vi.unstubAllEnvs()
  vi.stubEnv('TELEGRAM_BOT_TOKEN', '1:token')
  vi.stubEnv('CRON_SECRET', 's3cret')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const [, method] = url.match(/^https:\/\/api\.telegram\.org\/bot1:token\/(\w+)$/)!
    const body = JSON.parse(String(init.body))
    const res = answer(method, body)
    if (method === 'sendMessage' && res.ok) sent.push(body)
    return res
  })
})

const say = (text: unknown, id = 7, type = 'private') => handle({ message: { chat: { id, type }, text } })
const texts = () => sent.splice(0).map(m => m.text)
const all = async (table: string) => (await db.query(`select * from ${table} order by 1, 2`)).rows
const errors: string[] = []
async function hour(data = base, until = Infinity) {
  errors.length = 0
  await checkAll(db, data, async (part, work) => { try { await work() } catch (e) { errors.push(`${part}: ${(e as Error).message}`) } }, until)
  return texts()
}
const later = (hours: number) => db.query(`update alerts set last_sent_at = last_sent_at - $1 * interval '1 hour'`, [hours])
const forbidden = () => Response.json({ ok: false, description: 'Forbidden: bot was blocked by the user' }, { status: 403 })

test('signing up from the web page stores the wallet and tells its state at once', async () => {
  await say(`/start ${W}`)
  expect(await all('subscriptions')).toMatchObject([{ wallet: W }])
  const [text] = texts()
  expect(text).toMatch('0xd8dA…6045')
  expect(text).toMatch('We found no hacked contract that can take your tokens')
  expect(text).toMatch(/checks \d+ to \d+ common tokens on each chain, not every token/)
  expect(text).toMatch('does not read other chains yet, such as Avalanche')
  expect(await hour()).toEqual([])
})

// It approves nothing, so the bot would call it clear for ever, and the person would feel watched over.
test('the address of a hacked contract is named as such, and not watched', async () => {
  await say(OLD.address)
  await say(`/start ${OLD.address}`)
  expect(await all('subscriptions')).toEqual([])
  expect(world.reader).not.toHaveBeenCalled()
  expect(sent[0].reply_markup!.inline_keyboard.flat()).toEqual([{ text: 'Evidence', url: 'https://ajar-five.vercel.app/hacks/old' }])
  for (const text of texts()) expect(text).toMatch(/hacked contract, not your wallet.*Old Hack.*Send me your own wallet/s)
})

test('old exposures come in one message at sign-up, and are not repeated by the next run', async () => {
  approve(W, OLD)
  approve(W, { address: address(3) })
  await say(W)
  expect(sent).toHaveLength(1)
  expect(sent[0].text).toMatch('still exposed to 2 past hacks')
  expect(sent[0].text).toMatch(`Contract ${OLD.address} can take`)
  expect(sent[0].text).toMatch('Base Hack')
  expect(sent[0].text).toMatch(/Fake copies appear after big hacks.*Ajar never asks for a signature/s)
  expect(sent[0].reply_markup!.inline_keyboard.flat().map(b => new URL(b.url).host)).toEqual(['revoke.cash', 'ajar-five.vercel.app', 'revoke.cash', 'ajar-five.vercel.app'])
  texts()
  expect(await hour()).toEqual([])
})

test('a new hack alerts the wallets that are exposed, once, and nobody else', async () => {
  await say(W)
  await say(W2, 8)
  texts()
  approve(W, NEW)
  await checkAll(db, withNew, async (_part, work) => { await work() }, Infinity)
  expect(sent.map(m => String(m.chat_id))).toEqual(['7'])
  expect(texts()[0]).toMatch(/hacked contract can take.*New Hack/s)
  expect(await hour(withNew)).toEqual([])
})

test('reminds after 24 and 72 hours, and never a third time', async () => {
  approve(W, OLD)
  chain.holds.add(W)
  await say(W)
  texts()
  await later(23)
  expect(await hour()).toEqual([])
  await later(1)
  expect(await hour()).toEqual([expect.stringMatching(/^Reminder.*Old Hack/s)])
  await later(47)
  expect(await hour()).toEqual([])
  await later(1)
  expect(await hour()).toEqual([expect.stringMatching(/last reminder/)])
  await later(1000)
  expect(await hour()).toEqual([])
})

test('does not remind while the wallet holds none of the token, and does once it holds some', async () => {
  approve(W, OLD)
  await say(W)
  expect(texts()[0]).toMatch('You hold none of these now, but any you receive later are at risk.')
  await later(1000)
  expect(await hour()).toEqual([])
  chain.holds.add(W)
  expect(await hour()).toEqual([expect.stringMatching(/^Reminder/)])
})

test('says once that the approval is gone, and alerts again after a new approval', async () => {
  approve(W, OLD)
  await say(W)
  texts()
  chain.approved.clear()
  expect(await hour()).toEqual([expect.stringMatching(/no longer approves.*Old Hack/s)])
  expect(await hour()).toEqual([])
  approve(W, OLD)
  expect(await hour()).toEqual([expect.stringMatching(/hacked contract can take/)])
})

test('a chain that does not answer is never "clear"', async () => {
  approve(W, OLD)
  await say(W)
  texts()
  chain.approved.clear()
  chain.down.add(56)
  expect(await hour()).toEqual([])
  await say('/check')
  expect(texts()[0]).toMatch('BNB Chain could not be checked')
  chain.down.clear()
  expect(await hour()).toEqual([expect.stringMatching('no longer approves')])
})

test('a hack that moves to another entry, or leaves the list, causes no message', async () => {
  approve(W, OLD)
  await say(W)
  texts()
  const renamed = { ...base, incidents: [hack('public-name', 'Old Protocol Hack', OLD), ...base.incidents.slice(1)] }
  expect(await hour(renamed)).toEqual([])
  expect(await hour({ ...base, incidents: base.incidents.slice(1) })).toEqual([])
  expect(errors).toEqual([])
  expect(await all('alerts')).toMatchObject([{ cleared_at: null }])
})

test('a message that could not be sent is sent by the next run, and not twice', async () => {
  await say(W)
  texts()
  approve(W, NEW)
  answer = () => Response.json({ ok: false, description: 'Too Many Requests' }, { status: 429 })
  expect(await hour(withNew)).toEqual([])
  expect(errors).toEqual([expect.stringMatching('429')])
  expect(errors[0]).not.toMatch(/0xd8dA|token/)
  answer = () => Response.json({ ok: true, result: {} })
  expect(await hour(withNew)).toHaveLength(1)
  expect(await hour(withNew)).toEqual([])
})

test('a person who blocked the bot is erased, and the others still get their alert', async () => {
  await say(W)
  await say(W2)
  await say(W, 8)
  texts()
  approve(W, NEW)
  approve(W2, NEW)
  answer = (_method, body) => (String(body.chat_id) === '7' ? forbidden() : Response.json({ ok: true, result: {} }))
  expect(await hour(withNew)).toHaveLength(1)
  expect(errors).toEqual([])
  expect((await all('subscriptions')).map(s => Number(s.chat_id))).toEqual([8])
})

test('blocking the bot erases everything at once', async () => {
  await say(W)
  await handle({ my_chat_member: { chat: { id: 7, type: 'private' }, new_chat_member: { status: 'kicked' } } })
  expect(await all('subscriptions')).toEqual([])
})

test('a run that is out of time says how many wallets are left, and the next run starts with them', async () => {
  await say(W)
  await say(W2)
  texts()
  expect(await hour(base, 0)).toEqual([])
  expect(errors).toEqual([expect.stringMatching('2 wallets')])
})

test('an exposure that was found is told, also when every chain is incomplete', async () => {
  await say(W)
  texts()
  approve(W, NEW)
  world.data = withNew
  const good = world.reader.getMockImplementation()!
  world.reader.mockImplementation(async (id: number, calls: Call[]) => (await good(id, calls)).map((r: Read, i: number) => (i === 0 ? { status: 'failure' } : r)))
  expect(await hour(withNew)).toEqual([expect.stringMatching('New Hack')])
  expect(errors).toEqual([expect.stringMatching('No chain')])
})

test('a run in which no chain answers is an error', async () => {
  await say(W)
  for (const id of [1, 10, 56, 137, 8453, 42161]) chain.down.add(id)
  await hour()
  expect(errors).toEqual([expect.stringMatching('No chain')])
})

test('at most 5 wallets a chat, and the same wallet only once', async () => {
  for (let i = 1; i <= 5; i++) await say(wallet(i))
  await say(wallet(1))
  texts()
  await say(wallet(6))
  expect(texts()[0]).toMatch('at most 5 wallets')
  expect(await all('subscriptions')).toHaveLength(5)
  await say(wallet(6), 8)
  expect(await all('subscriptions')).toHaveLength(6)
})

test('when every place is taken, new wallets are refused, and nobody who is watched loses anything', async () => {
  vi.stubEnv('TELEGRAM_OWNER_ID', '99')
  await db.query(`insert into subscriptions (chat_id, wallet) select 1000 + n, '0x' || n from generate_series(1, $1::int) n`, [MAX_TOTAL - 1])
  await say(W)
  expect(sent.map(m => String(m.chat_id))).toEqual(['99', '7'])
  expect(texts()[0]).toMatch('The bot is full')

  world.reader.mockClear()
  await say(W2, 8)
  expect(texts()).toEqual([expect.stringContaining(`https://ajar-five.vercel.app/check#${W2}`)])
  expect(world.reader).not.toHaveBeenCalled()
  expect(await all('subscriptions')).toHaveLength(MAX_TOTAL)

  await say(W)
  expect(texts()).toEqual([expect.stringMatching(/^Watching/)])
  await say('/delete')
  await say(W2, 8)
  expect(texts().at(-1)).toMatch(/^Watching/)
})

test('the last place is given out also when the owner cannot be told', async () => {
  vi.stubEnv('TELEGRAM_OWNER_ID', '99')
  await db.query(`insert into subscriptions (chat_id, wallet) select 1000 + n, '0x' || n from generate_series(1, $1::int) n`, [MAX_TOTAL - 1])
  answer = (method, body) => (method === 'sendMessage' && body.chat_id === '99' ? forbidden() : Response.json({ ok: true, result: {} }))
  await say(W)
  expect(texts()).toEqual([expect.stringMatching(/^Watching/)])
  expect(await all('subscriptions')).toHaveLength(MAX_TOTAL)
})

test('lists wallets, and removes the one that was meant, also when the command is sent twice', async () => {
  await say(W)
  await say(W2)
  texts()
  await say('/list')
  const [list] = texts()
  expect(list).toMatch(W)
  const command = list.match(/\/remove_\w+/)![0]
  expect(command.length).toBeLessThanOrEqual(32)
  await say(command)
  await say(command)
  expect(await all('subscriptions')).toHaveLength(1)
  await say('/remove')
  expect(texts().at(-1)).toMatch('/remove_')
})

test('two wallets that start alike are not removed together, and half a command removes nothing', async () => {
  await say(wallet(1))
  await say(wallet(2))
  await say('/remove_00000000')
  await say('/remove_')
  expect(await all('subscriptions')).toHaveLength(2)
  texts()
  await say('/list')
  await say(texts()[0].match(/\/remove_\w+/)![0])
  expect(await all('subscriptions')).toMatchObject([{ wallet: wallet(2) }])
})

test('deletes only what belongs to the chat', async () => {
  approve(W, OLD)
  await say(W)
  await say(W, 8)
  await say('/delete')
  expect(texts().at(-1)).toMatch('erased')
  expect((await all('subscriptions')).map(s => Number(s.chat_id))).toEqual([8])
  expect((await all('alerts')).map(s => Number(s.chat_id))).toEqual([8])
})

test.each([['/start', 'Send me a wallet address'], ['/help', 'Send me a wallet address'], [W.replace('37', '73'), 'not a wallet address'], ['hello', 'not a wallet address'], ['/start not-a-wallet', 'not a wallet address'], ['/check', 'Send me a wallet address'], ['/list', 'Send me a wallet address']])('answers %j and stores nothing', async (text, reply) => {
  await say(text)
  expect(texts()).toEqual([expect.stringContaining(reply)])
  expect(await all('subscriptions')).toEqual([])
})

test('stays silent in groups, and for messages without text', async () => {
  await say(W, -5, 'group')
  await say(undefined)
  await handle({})
  await handle(null)
  expect(sent).toEqual([])
  expect(await all('subscriptions')).toEqual([])
})

test('one chat cannot start checks without end', async () => {
  await say(W)
  for (let i = 0; i < 20; i++) await say('/check')
  expect(world.reader.mock.calls.length).toBeLessThanOrEqual(60)
  expect(texts().at(-1)).toMatch('Try again in a minute')
})

test('a flood of messages gets 20 answers and one notice, and others still get theirs', async () => {
  for (let i = 0; i < 40; i++) await say('hello')
  const answers = texts()
  expect(answers).toHaveLength(21)
  expect(answers[20]).toMatch('did not read')
  await say('hello', 8)
  expect(texts()).toHaveLength(1)
})

test('an error inside is told to the person, without details', async () => {
  world.data = null
  await say(W)
  expect(texts()).toEqual(['Something went wrong. Please try again in a minute.'])
})

test('names from the chain cannot become commands or mentions, and long lists are cut', async () => {
  const nft = (n: number, name: string) => ({ chainId: 1 as const, contract: address(5), address: address(100 + n), name })
  world.data = { ...base, nfts: [nft(1, '/delete'), nft(2, '@evil_bot'), nft(3, 'Art / Blocks'), nft(4, 'Four'), nft(5, 'Five')] }
  world.reader.mockImplementation(async (_id: number, calls: Call[]) => calls.map((c): Read => ({ status: 'success', result: BigInt(c.functionName !== 'allowance' && c.args[0] === W) })))
  await say(W)
  const [text] = texts()
  expect(text).not.toMatch(/every \/|@/)
  expect(text).toMatch('every delete NFT you own')
  expect(text).toMatch('Art / Blocks')
  expect(text).toMatch('and 2 more')
  expect(text.length).toBeLessThan(4096)
})

test('one hack with several contracts and tokens of the same name reads as one hack', async () => {
  const two = { chainId: 56 as const, address: address(9) }
  const lp = (n: number) => ({ chainId: 56 as const, address: address(200 + n), symbol: 'LP', decimals: 1 })
  world.data = { ...base, incidents: [hack('old', 'Old Hack', OLD, two)], tokens: [...base.tokens, lp(1), lp(2)] }
  approve(W, OLD)
  approve(W, two)
  await say(W)
  const [{ text, reply_markup }] = sent
  expect(text.match(/Old Hack/g)).toHaveLength(1)
  expect(text.match(/can take:/g)).toHaveLength(2)
  expect(text.match(/- up to 0\.1 LP \(2 different tokens\)$/gm)).toHaveLength(2)
  expect(reply_markup!.inline_keyboard.map(row => row.map(b => b.text.split(' ')[0]))).toEqual([['Revoke', 'Evidence'], ['Revoke']])
})

test('says how much the wallet holds of what can be taken', async () => {
  approve(W, OLD)
  chain.holds.add(W)
  await say(W)
  expect(texts()[0]).toMatch('- up to 1 T56. You hold 1 T56 now.')
})

const update = (secret: string | null, body = JSON.stringify({ message: { chat: { id: 7, type: 'private' }, text: W } })) =>
  webhook(new Request('http://localhost/api/telegram', { method: 'POST', body, headers: secret ? { 'x-telegram-bot-api-secret-token': secret } : {} }))

test('the webhook refuses strangers, and everyone while no bot is set', async () => {
  expect((await update(null)).status).toBe(401)
  expect((await update('wrong')).status).toBe(401)
  const secret = webhookSecret()!
  expect(secret).toMatch(/^[0-9a-f]{64}$/)
  vi.stubEnv('TELEGRAM_BOT_TOKEN', '')
  expect((await update(secret)).status).toBe(401)
  expect((await update('null')).status).toBe(401)
  expect(world.later).toEqual([])
})

test('the webhook answers first and works after, and survives a broken body', async () => {
  expect((await update(webhookSecret())).status).toBe(200)
  expect(sent).toEqual([])
  await Promise.all(world.later.splice(0).map(work => work()))
  expect(sent).toHaveLength(1)
  expect((await update(webhookSecret(), '{')).status).toBe(200)
  await Promise.all(world.later.map(work => work()))
})

test('the hourly endpoint needs the secret, and records its run', async () => {
  const call = (authorization: string) => hourly(new Request('http://localhost/api/alerts', { method: 'POST', headers: { authorization } }))
  expect((await call('Bearer nope')).status).toBe(401)
  expect((await call('Bearer s3cret')).status).toBe(202)
  await Promise.all(world.later.map(work => work()))
  expect(await all('alert_runs')).toMatchObject([{ error: null, finished_at: expect.any(Date) }])
})

test('the hourly run writes what is missing on the locked record, and says when it could not', async () => {
  const store = hippius()
  setUpHippius()
  vi.stubGlobal('fetch', store.fetch)
  const run = async () => {
    await db.query('truncate alert_runs')
    world.later.length = 0
    await hourly(new Request('http://localhost/api/alerts', { method: 'POST', headers: { authorization: 'Bearer s3cret' } }))
    await Promise.all(world.later.map(work => work()))
    return (await all('alert_runs'))[0].error
  }
  expect(await run()).toBeNull()
  expect([...store.files.keys()]).toEqual(['hacks/velo-farm-bridge.json'])
  store.down = true
  expect(await run()).toMatch(/record.*400/i)
})
