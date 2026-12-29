// Asks the owner about every hack that early detection found. Nothing goes on the site without a tap from the owner.
import type { Hex } from 'viem'
import { CHAINS } from '../chains.ts'
import type { OwnHack } from '../data.ts'
import { type Db, transaction } from '../db.ts'
import type { Task } from '../detect/harnyx.ts'
import { prices, toHack } from '../detect/proposal.ts'
import { type Evidence, liveChains, namedContracts, prove, txHashes } from '../detect/prove.ts'
import type { Attempt } from '../hourly.ts'
import { liveDataset, refreshOwnHacks } from '../live.ts'
import { cleanName } from '../names.ts'
import { formatDate, stolenText } from '../view.ts'
import { contractKey, plain, SITE } from './messages.ts'
import { type Button, callTelegram, type Message, send } from './telegram.ts'

const TOKENS = 8
const owner = () => process.env.TELEGRAM_OWNER_ID || null
export const isOwner = (id: number | string) => owner() !== null && String(id) === owner()

type Lead = { id: unknown; key: string; result: string }
type Post = { id: string; author: string; text: string }

// Looks at each lead once. When a chain refuses or a message cannot be sent, nothing is noted, and the next run tries again, for three days.
export async function propose(db: Db, attempt: Attempt): Promise<void> {
  if (!owner()) return
  const { rows } = await db.query(
    `select id, key, result from leads l where result is not null and collected_at > now() - interval '3 days'
     and not exists (select from proposals p where p.lead_id = l.id) order by id`,
  )
  for (const lead of rows) await attempt(`Proof for lead ${lead.id}`, () => examine(db, lead))
}

// `/proof 12 0x…` or a link to the transaction: the owner found what the sources did not name.
export async function proveAgain(db: Db, text: string): Promise<Message | undefined> {
  const [, id, hash] = text.match(/^\/proof\s+(\d{1,9})\s+\S*?(0x[0-9a-f]{64})(?![0-9a-f])/i) ?? []
  if (!id) return { text: 'Send it like this: /proof 12 0x…, with the number of the lead and the transaction.' }
  const { rows: [lead] } = await db.query('select id, key, result from leads where id = $1 and result is not null', [id])
  if (!lead) return { text: `There is no lead ${id} with a result.` }
  if (!(await examine(db, lead, hash))) return { text: 'There is nothing to prove: no contract is named, or all of them are on the list.' }
}

async function examine(db: Db, lead: Lead, hash?: string): Promise<boolean> {
  const task: Task = JSON.parse(lead.result)
  const listed = new Set((await liveDataset()).incidents.flatMap(i => i.contracts.map(c => contractKey({ chainId: c.chainId, contract: c.address }))))
  const isNew = (chainId: number) => (c: { address: string }) => !listed.has(contractKey({ chainId, contract: c.address }))
  const named = namedContracts(task).filter(c => isNew(c.chainId)(c))
  if (!named.length) {
    await db.query(`insert into proposals (lead_id, decision, decided_at) values ($1, 'skipped', now()) on conflict do nothing`, [lead.id])
    return false
  }
  const posts: Post[] = (await db.query('select id, author, text from posts where lead_id = $1 order by posted_at', [lead.id])).rows
  const found = await prove(task, txHashes(task, [hash ?? '', ...posts.map(p => p.text)]), liveChains)
  const contracts = found?.contracts.filter(isNew(found.chainId)) ?? []
  const evidence = found && contracts.length ? { ...found, contracts } : null
  const hack = evidence && toHack({ key: lead.key, protocol: task.output!.protocol, posts }, evidence, await prices(evidence), new Date().toISOString().slice(0, 10))
  const post: Button[] = posts.filter(p => /^\w+$/.test(p.author) && /^\d+$/.test(p.id)).slice(0, 1).map(p => ({ text: 'Post', url: `https://x.com/${p.author}/status/${p.id}` }))
  await transaction(db, async () => {
    // What is on the site stays there until the owner takes it off.
    await db.query(
      `insert into proposals (lead_id, evidence, hack) values ($1, $2, $3)
       on conflict (lead_id) do update set evidence = excluded.evidence, hack = excluded.hack, decision = null, decided_at = null where proposals.decision is distinct from 'approved'`,
      [lead.id, evidence && JSON.stringify(evidence), hack && JSON.stringify(hack)],
    )
    await send(owner()!, evidence && hack ? provenMessage(String(lead.id), evidence, hack, task, post) : unprovenMessage(String(lead.id), named, task, post))
  })
  return true
}

// The words of an AI that read public pages. Shown to the owner only, without anything to press.
const quote = (task: Task) => plain((task.output?.summary ?? '').replace(/\S*(:\/\/|\w\.[a-z]{2})\S*/gi, '…')).slice(0, 300)
const txUrl = (chainId: Evidence['chainId'], hash: Hex) => `${CHAINS[chainId].chain.blockExplorers!.default.url}/tx/${hash}`

function provenMessage(id: string, e: Evidence, { incident }: OwnHack, task: Task, post: Button[]): Message {
  const sensitive = e.contracts.filter(c => c.sensitive)
  return {
    text: [
      `New hack to review: ${plain(incident.name)}\n${CHAINS[e.chainId].name}, ${formatDate(e.date)}, ${stolenText(incident.stolen)}`,
      `${e.wallets} wallets lost tokens in transactions that they did not send. They had approved:\n${e.contracts.map(c => `${c.address}: ${c.wallets} wallets`).join('\n')}`,
      `Taken:\n${e.tokens.slice(0, TOKENS).map(t => plain(`${t.symbol}: ${t.wallets} wallets`)).join('\n')}${e.tokens.length > TOKENS ? `\nand ${e.tokens.length - TOKENS} more` : ''}`,
      `Harnyx says, not checked: ${quote(task)}`,
      sensitive.length ? `Careful: ${sensitive.map(c => c.address).join(', ')} moves tokens for many people as its normal work, which can look like a drain. It cannot be approved here.` : '',
    ].filter(Boolean).join('\n\n'),
    buttons: [
      [{ text: 'Transaction', url: txUrl(e.chainId, e.transactions[0]) }, ...post],
      [...(sensitive.length ? [] : [{ text: 'Approve', callback_data: `approve:${id}` }]), { text: 'Reject', callback_data: `reject:${id}` }],
    ],
  }
}

function unprovenMessage(id: string, named: ReturnType<typeof namedContracts>, task: Task, post: Button[]): Message {
  const [first] = named
  return {
    text: [
      `Not proven: ${plain(cleanName(task.output!.protocol, first.address))}`,
      `Harnyx names:\n${named.slice(0, 5).map(c => `${c.address}, ${CHAINS[c.chainId].name}`).join('\n')}${named.length > 5 ? `\nand ${named.length - 5} more` : ''}`,
      'The transactions in its sources do not show three wallets that somebody else emptied through these contracts. That does not mean there was no hack.',
      `Harnyx says, not checked: ${quote(task)}`,
      `If you find the transaction, send me:\n/proof ${id} 0x…`,
    ].join('\n\n'),
    buttons: [[{ text: 'Contract', url: `${CHAINS[first.chainId].chain.blockExplorers!.default.url}/address/${first.address}` }, ...post]],
  }
}

const SENSITIVE = `evidence->'contracts' @> '[{"sensitive": true}]'`
const DECISIONS = { approve: 'approved', reject: 'rejected', remove: 'removed' }

// Returns the short text that Telegram shows over the button.
export async function decide(db: Db, chatId: string, messageId: number, data: string): Promise<string> {
  const [, action, id] = data.match(/^(approve|reject|remove):(\d{1,9})$/) ?? []
  if (!action) return 'This button is not known.'
  const decision = DECISIONS[action as keyof typeof DECISIONS]
  const { rows: [row] } = await db.query(
    `update proposals set decision = $2, decided_at = now()
     where lead_id = $1 and hack is not null and ($2 <> 'approved' or not ${SENSITIVE}) returning hack, ${SENSITIVE} as sensitive`,
    [id, decision],
  )
  if (!row) return 'There is nothing to decide here.'
  refreshOwnHacks()
  const { incident }: OwnHack = row.hack
  const live = decision === 'approved'
  const buttons: Button[][] = live
    ? [[{ text: 'Open the page', url: `${SITE}/incidents/${incident.slug}` }, { text: 'Remove', callback_data: `remove:${id}` }]]
    : row.sensitive ? [] : [[{ text: 'Approve', callback_data: `approve:${id}` }]]
  const text = `${plain(incident.name)}\n${live ? 'On the site. People who are exposed get their alert within the hour.' : 'Not on the site.'}`
  await callTelegram('editMessageText', { chat_id: chatId, message_id: messageId, text, reply_markup: { inline_keyboard: buttons } }).catch(error => {
    if (!String(error).includes('not modified')) throw error // the second of two taps
  })
  return `This hack is ${decision}.`
}
