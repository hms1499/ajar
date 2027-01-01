// Who watches which wallet, and what to tell them.
import type { Address } from 'viem'
import { checkWallet, liveReader } from '../check.ts'
import { coverage, type Dataset } from '../data.ts'
import { type Db, transaction } from '../db.ts'
import type { Attempt } from '../hourly.ts'
import { countReads } from '../status.ts'
import { toView } from '../view.ts'
import { alert, cleared, contractKey, type Found, reminder, status } from './messages.ts'
import { Blocked, send } from './telegram.ts'

export const MAX_WALLETS = 5
export const MAX_TOTAL = 100 // of all people together: what one hourly run can check, see checkAll

export const wallets = async (db: Db, chatId: string): Promise<Address[]> =>
  (await db.query('select wallet from subscriptions where chat_id = $1 order by created_at, wallet', [chatId])).rows.map(r => r.wallet)

export const erase = (db: Db, chatId: string) => db.query('delete from subscriptions where chat_id = $1', [chatId])

export const remove = (db: Db, chatId: string, wallet: Address) =>
  db.query('delete from subscriptions where chat_id = $1 and wallet = $2', [chatId, wallet])

// chat: this person has the most wallets one can have. full: all places are taken. last: watched, and this was the last place.
export const subscribe = (db: Db, chatId: string, wallet: Address): Promise<'watched' | 'last' | 'chat' | 'full'> =>
  transaction(db, async () => {
    // One at a time, or wallets that are sent together would all see the same free place.
    await db.query(`select pg_advisory_xact_lock(hashtext('subscriptions'))`)
    const { rows: [now] } = await db.query(
      'select count(*)::int as total, count(*) filter (where chat_id = $1)::int as mine, count(*) filter (where chat_id = $1 and wallet = $2)::int as known from subscriptions',
      [chatId, wallet],
    )
    if (now.known) return 'watched'
    if (now.mine >= MAX_WALLETS) return 'chat'
    if (now.total >= MAX_TOTAL) return 'full'
    await db.query('insert into subscriptions (chat_id, wallet) values ($1, $2)', [chatId, wallet])
    return now.total + 1 === MAX_TOTAL ? 'last' : 'watched'
  })

async function check(db: Db, wallet: Address, data: Dataset) {
  const views = (await checkWallet(wallet, data, liveReader)).map(r => toView(wallet, r))
  await countReads(db, views)
  const found: Found[] = views.flatMap(v => v.exposures.map(e => ({ ...e, chainId: v.chainId })))
  return { views, found, complete: views.filter(v => v.state !== 'unknown' && !v.incomplete).map(v => v.chainId) }
}

// Notes that the chat knows about these contracts, and returns the ones it did not know about, or that were clear in between.
async function note(db: Db, chatId: string, wallet: Address, found: Found[]): Promise<Found[]> {
  const fresh = new Set<string>()
  for (const [key, [e]] of Map.groupBy(found, contractKey)) {
    const { rows } = await db.query(
      `insert into alerts (chat_id, wallet, chain_id, contract) values ($1, $2, $3, $4)
       on conflict (chat_id, wallet, chain_id, contract) do update set cleared_at = null, reminders = 0, last_sent_at = now() where alerts.cleared_at is not null
       returning contract`,
      [chatId, wallet, e.chainId, e.contract.toLowerCase()],
    )
    if (rows.length) fresh.add(key)
  }
  return found.filter(e => fresh.has(contractKey(e)))
}

// Answers a person who asked: everything that is open now, in one message.
export async function tellStatus(db: Db, data: Dataset, chatId: string, wallet: Address, isNew: boolean): Promise<void> {
  const { views, found } = await check(db, wallet, data)
  await transaction(db, async () => {
    await note(db, chatId, wallet, found)
    await send(chatId, status(wallet, views, found, isNew, coverage(data)))
  })
}

// Tells only what changed. Each message goes out inside the transaction that notes it: if it cannot be sent, the next run tries again,
// and a second run at the same time waits for the row and then finds nothing left to say.
async function tellChanges(db: Db, data: Dataset, chatId: string, wallet: Address): Promise<void> {
  const { found, complete } = await check(db, wallet, data)
  const keys = (list: Found[]) => [...new Set(list.map(contractKey))]
  const mine = `chat_id = $1 and wallet = $2 and cleared_at is null and (chain_id || ':' || contract)`

  await transaction(db, async () => {
    const fresh = await note(db, chatId, wallet, found)
    if (fresh.length) await send(chatId, alert(wallet, fresh))
  })

  // Only for what can be taken today. A balance that could not be read may be more than zero.
  await transaction(db, async () => {
    const { rows } = await db.query(
      `update alerts set reminders = reminders + 1, last_sent_at = now()
       where ${mine} = any($3) and reminders < 2 and last_sent_at <= now() - (case reminders when 0 then 24 else 48 end) * interval '1 hour'
       returning chain_id || ':' || contract as key, reminders`,
      [chatId, wallet, keys(found.filter(e => !e.empty))],
    )
    const due = new Set(rows.map(r => r.key))
    if (due.size) await send(chatId, reminder(wallet, found.filter(e => due.has(contractKey(e))), rows.every(r => r.reminders === 2)))
  })

  // Gone means: the chain was read completely, and the contract is still on our list but no longer approved.
  const listed = new Map(data.incidents.flatMap(i => i.contracts.map(c => [contractKey({ ...c, contract: c.address }), { name: i.name, contract: c.address }])))
  await transaction(db, async () => {
    const { rows } = await db.query(
      `update alerts set cleared_at = now() where ${mine} = any($3) and chain_id = any($4) and not (chain_id || ':' || contract) = any($5)
       returning chain_id || ':' || contract as key`,
      [chatId, wallet, [...listed.keys()], complete, keys(found)],
    )
    if (rows.length) await send(chatId, cleared(wallet, rows.map(r => listed.get(r.key)!)))
  })
  if (!complete.length) throw new Error('No chain could be read completely.')
}

// shortcut: one wallet after the other, about 100 in a run, so MAX_TOTAL stops there. For more, read many wallets in one request, and only for new hacks.
export async function checkAll(db: Db, data: Dataset, attempt: Attempt, until: number): Promise<void> {
  const { rows } = await db.query('select chat_id, wallet from subscriptions order by checked_at nulls first, created_at')
  for (const [i, { chat_id, wallet }] of rows.entries()) {
    if (Date.now() >= until) {
      return attempt('Alerts', async () => { throw new Error(`No time left for ${rows.length - i} wallets. The next run starts with them.`) })
    }
    await attempt('Alerts for one wallet', async () => {
      const chatId = String(chat_id)
      if (!(await wallets(db, chatId)).includes(wallet)) return // removed since the run began
      try {
        await tellChanges(db, data, chatId, wallet)
        await db.query('update subscriptions set checked_at = now() where chat_id = $1 and wallet = $2', [chatId, wallet])
      } catch (error) {
        if (!(error instanceof Blocked)) throw error
        await erase(db, chatId)
      }
    })
  }
}
