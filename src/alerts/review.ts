// Asks the owner about every hack that early detection found. Nothing goes on the site without a tap from the owner.
import { CHAINS } from '../chains.ts'
import type { OwnHack } from '../data.ts'
import { type Db, transaction } from '../db.ts'
import type { Task } from '../detect/harnyx.ts'
import { explorer, ownerDecisions, priceKey, prices, toHack, txUrl } from '../detect/proposal.ts'
import { type Evidence, isSensitive, liveChains, type NamedContract, namedContracts, prove, txHashes } from '../detect/prove.ts'
import type { Attempt } from '../hourly.ts'
import { liveDataset, refreshOwnHacks } from '../live.ts'
import { cleanName } from '../names.ts'
import { hasRecord, writeRecord } from '../record.ts'
import { shortAddress } from '../report.ts'
import { formatAmount, formatDate, stolenText } from '../view.ts'
import { contractKey, plain, SITE } from './messages.ts'
import { type Button, callTelegram, type Message, send } from './telegram.ts'

const SHOWN = 10 // contracts, and tokens, in one message
const TIME_FOR_ONE = 120_000
const owner = () => process.env.TELEGRAM_OWNER_ID || null
export const isOwner = (id: number | string) => owner() !== null && String(id) === owner()
export async function tellOwner(message: Message): Promise<void> {
  const id = owner()
  if (id) await send(id, message).catch(error => console.error('The owner could not be told.', error))
}

type Lead = { id: unknown; key: string; result: string }
type Post = { id: string; author: string; text: string }

// Looks at each lead once. When a chain refuses or a message cannot be sent, nothing is noted, and the next run tries again, for three days.
export async function propose(db: Db, attempt: Attempt, until: number): Promise<void> {
  if (!owner()) return
  const { rows } = await db.query(
    `select id, key, result from leads l where result is not null and collected_at > now() - interval '3 days'
     and not exists (select from proposals p where p.lead_id = l.id) order by id`,
  )
  for (const [i, lead] of rows.entries()) {
    if (Date.now() + TIME_FOR_ONE > until) {
      return attempt('Proofs', async () => { throw new Error(`No time left for ${rows.length - i} leads. The next run starts with them.`) })
    }
    await attempt(`Proof for lead ${lead.id}`, () => examine(db, lead, until))
  }
}

// `/proof 12 0x…` or a link to the transaction: the owner found what the sources did not name.
export async function proveAgain(db: Db, text: string): Promise<Message | undefined> {
  const [, id, hash] = text.match(/^\/proof\s+(\d{1,9})\s+\S*?(0x[0-9a-f]{64})(?![0-9a-f])/i) ?? []
  if (!id) return { text: 'Send it like this: /proof 12 0x…, with the number of the lead and the transaction.' }
  const { rows: [lead] } = await db.query('select l.id, l.key, l.result, p.decision from leads l left join proposals p on p.lead_id = l.id where l.id = $1 and l.result is not null', [id])
  if (!lead) return { text: `There is no lead ${id} with a result.` }
  if (lead.decision === 'approved') return { text: 'This hack is on the site. Remove it first, then send this again: both proofs are then put together.' }
  if (!(await examine(db, lead, Date.now() + 270_000, hash))) return { text: 'There is nothing to prove: no contract is named, or all of them are on the list.' }
}

async function examine(db: Db, lead: Lead, until: number, hash?: string): Promise<boolean> {
  const task: Task = JSON.parse(lead.result)
  const key = (c: NamedContract) => contractKey({ chainId: c.chainId, contract: c.address })
  const listed = new Set((await liveDataset()).incidents.flatMap(i => i.contracts.map(key)))
  const named = namedContracts(task)
  if (named.every(c => listed.has(key(c)))) {
    await db.query(`insert into proposals (lead_id, decision, decided_at) values ($1, 'skipped', now()) on conflict do nothing`, [lead.id])
    return false
  }
  const posts: Post[] = (await db.query('select id, author, text from posts where lead_id = $1 order by posted_at', [lead.id])).rows
  const suspects = named.filter(c => !listed.has(key(c)) && !isSensitive(c.address))
  const evidence = suspects.length ? await prove(suspects, txHashes(task, [hash ?? '', ...posts.map(p => p.text)]), liveChains(until)) : null
  const price = evidence ? await prices(evidence) : new Map<string, number>()
  const hack = evidence && toHack({ id: String(lead.id), key: lead.key, protocol: task.output!.protocol, posts }, evidence, price, new Date().toISOString().slice(0, 10))

  const proven = new Set(evidence?.contracts.map(key))
  const leftOut = named.filter(c => !proven.has(key(c))).map(c => `${c.address}, ${CHAINS[c.chainId].name}: ${listed.has(key(c)) ? 'already on the list' : isSensitive(c.address) ? 'moves tokens for many people as its normal work' : 'fewer than three wallets'}`)
  const post: Button[] = posts.filter(p => /^\w+$/.test(p.author) && /^\d+$/.test(p.id)).slice(0, 1).map(p => ({ text: 'Post', url: `https://x.com/${p.author}/status/${p.id}` }))
  const id = String(lead.id)
  await transaction(db, async () => {
    // What is on the site stays there until the owner takes it off.
    const { rows } = await db.query(
      `insert into proposals (lead_id, evidence, hack) values ($1, $2, $3)
       on conflict (lead_id) do update set evidence = excluded.evidence, hack = excluded.hack, decision = null, decided_at = null where proposals.decision is distinct from 'approved'
       returning lead_id`,
      [lead.id, evidence && JSON.stringify(evidence), hack && JSON.stringify(hack)],
    )
    if (!rows.length) return
    await send(owner()!, evidence && hack ? provenMessage(id, evidence, hack, price, leftOut, task, post) : unprovenMessage(id, named, leftOut, task, post))
  })
  return true
}

// The words of an AI that read public pages. Shown to the owner only, without anything to press.
const quote = (task: Task) => `Harnyx says, not checked: ${plain((task.output?.summary ?? '').replace(/\S*(:\/\/|\w\.[a-z]{2})\S*/gi, '…')).slice(0, 300)}`
const some = (lines: string[]) => [...lines.slice(0, SHOWN), ...(lines.length > SHOWN ? [`and ${lines.length - SHOWN} more`] : [])].join('\n')
const contractButtons = (contracts: NamedContract[]): Button[][] => {
  const all = contracts.slice(0, 4).map(c => ({ text: shortAddress(c.address), url: `${explorer(c.chainId)}/address/${c.address}` }))
  return [all.slice(0, 2), all.slice(2)].filter(row => row.length)
}

function provenMessage(id: string, e: Evidence, { incident }: OwnHack, price: Map<string, number>, leftOut: string[], task: Task, post: Button[]): Message {
  const chains = [...new Set(e.contracts.map(c => CHAINS[c.chainId].name))].join(' and ')
  const taken = e.tokens.map(t => plain(`${t.symbol} ${shortAddress(t.address)}: ${formatAmount(BigInt(t.amount), t.decimals)} from ${t.wallets} wallets${t.nft || price.has(priceKey(t)) ? '' : ', no known price'}`))
  return {
    text: [
      `New hack to review: ${plain(incident.name)}\n${chains}, ${formatDate(e.date)}, ${stolenText(incident.stolen)}`,
      `${e.wallets} wallets lost tokens in transactions that they did not send. They had approved:\n${some(e.contracts.map(c => `${c.address}, ${CHAINS[c.chainId].name}: ${c.wallets} wallets`))}`,
      `Taken:\n${some(taken)}`,
      price.size ? '' : 'No token here has a known price. Fake tokens look like this too, so open the transaction before you approve.',
      leftOut.length ? `Left out:\n${some(leftOut)}` : '',
      quote(task),
    ].filter(Boolean).join('\n\n'),
    buttons: [
      [{ text: 'Transaction', url: txUrl(e.transactions[0]) }, ...post],
      ...contractButtons(e.contracts),
      [{ text: 'Approve', callback_data: `approve:${id}` }, { text: 'Reject', callback_data: `reject:${id}` }],
    ],
  }
}

const unprovenMessage = (id: string, named: NamedContract[], leftOut: string[], task: Task, post: Button[]): Message => ({
  text: [
    `Not proven: ${plain(cleanName(task.output!.protocol, named[0].address))}`,
    `Harnyx names:\n${some(leftOut)}`,
    'The transactions in its sources do not show three wallets that somebody else emptied through one of these contracts. That does not mean there was no hack.',
    quote(task),
    `If you find the transaction, send me:\n/proof ${id} 0x…`,
  ].join('\n\n'),
  buttons: [...(post.length ? [post] : []), ...contractButtons(named)],
})

const DECISIONS = { approve: 'approved', reject: 'rejected', remove: 'removed' }

// Returns the short text that Telegram shows over the button.
export async function decide(db: Db, chatId: string, messageId: number, data: string): Promise<string> {
  const [, action, id] = data.match(/^(approve|reject|remove):(\d{1,9})$/) ?? []
  if (!action) return 'This button is not known.'
  const decision = DECISIONS[action as keyof typeof DECISIONS]
  const { rows: [row] } = await db.query('update proposals set decision = $2, decided_at = now() where lead_id = $1 and hack is not null returning hack', [id, decision])
  if (!row) return 'There is nothing to decide here.'
  refreshOwnHacks()
  const { incident }: OwnHack = row.hack
  const live = decision === 'approved'
  const buttons: Button[][] = live
    ? [[{ text: 'Open the page', url: `${SITE}/hacks/${incident.slug}` }, { text: 'Remove', callback_data: `remove:${id}` }]]
    : [[{ text: 'Approve', callback_data: `approve:${id}` }]]
  const text = `${plain(incident.name)}\n${live ? 'On the site. People who are exposed get their alert within the hour.' : 'Not on the site.'}`
  await callTelegram('editMessageText', { chat_id: chatId, message_id: messageId, text, reply_markup: { inline_keyboard: buttons } }).catch(error => {
    if (!String(error).includes('not modified')) throw error // the second of two taps
  })
  // Last, because the decision counts without it. The hourly job writes what is missing.
  if (hasRecord()) await writeRecord(await ownerDecisions(db)).then(refreshOwnHacks).catch(error => console.error('The record on Hippius was not written.', error))
  return `This hack is ${decision}.`
}
