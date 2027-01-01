// Every message of the bot. The texts are fixed here, and links go only to Revoke.cash and our own site.
import type { Address } from 'viem'
import { CHAINS, type ChainId, OTHER_CHAINS } from '../chains.ts'
import { shortAddress } from '../report.ts'
import { type ChainView, type ExposureView, formatDate, heldFirst, REVOKE_NOTE, summarize } from '../view.ts'
import type { Message } from './telegram.ts'

export const SITE = 'https://ajar-five.vercel.app'
const CONTRACTS = 5
const TOKENS = 3

export type Found = ExposureView & { chainId: ChainId }
export const contractKey = (c: { chainId: number; contract: string }) => `${c.chainId}:${c.contract.toLowerCase()}`

// Collections choose their own names, and Telegram turns "/word" and "@word" into something to press.
export const plain = (text: string) => text.replace(/(?<!\w)[@/]+(?=\w)/g, '')
const names = (chains: ChainId[]) => new Intl.ListFormat('en').format(chains.map(id => CHAINS[id].name))

// What one contract can take. Different tokens can have the same name, and then share a line.
function takes(tokens: Found[]): string {
  const lines = [...Map.groupBy(tokens, t => `${t.amount} ${t.holding}`).values()].map(same =>
    plain(`- ${same[0].amount}${same.length > 1 ? ` (${same.length} different tokens)` : ''}${same[0].empty ? '' : `. ${same[0].holding}`}`),
  )
  return [
    `Contract ${tokens[0].contract} can take:`,
    ...lines.slice(0, TOKENS),
    ...(lines.length > TOKENS ? [`- and ${lines.length - TOKENS} more`] : []),
    ...(tokens.every(t => t.empty) ? ['You hold none of these now, but any you receive later are at risk.'] : []),
  ].join('\n')
}

function describe(wallet: Address, found: Found[]): Required<Message> {
  const contracts = [...Map.groupBy(heldFirst(found), contractKey).values()]
  const hacks = [...Map.groupBy(contracts.slice(0, CONTRACTS), ([e]) => `${e.slug} ${e.chainId}`).values()]
  const parts = hacks.map(hack => {
    const [[{ name, date, chainId }]] = hack
    return [`${plain(name)}, ${formatDate(date)}, ${CHAINS[chainId].name}`, ...hack.map(takes)].join('\n\n')
  })
  if (contracts.length > CONTRACTS) parts.push(`And ${contracts.length - CONTRACTS} more contracts. See all of them: ${SITE}/check#${wallet}`)
  return {
    text: `${parts.join('\n\n')}\n\n${REVOKE_NOTE}\n\nAjar never asks for a signature, a seed phrase or a private key.`,
    buttons: hacks.flatMap(hack =>
      hack.map(([e], i) => [
        { text: `Revoke ${shortAddress(e.contract)}`, url: e.revokeUrl },
        ...(i ? [] : [{ text: 'Evidence', url: `${SITE}/hacks/${e.slug}` }]),
      ]),
    ),
  }
}

// covers: what a clear answer does not say about other tokens.
export function status(wallet: Address, views: ChainView[], found: Found[], isNew: boolean, covers: string): Message {
  const unread = views.filter(v => v.state === 'unknown' || v.incomplete).map(v => v.chainId)
  const { text, buttons } = found.length ? describe(wallet, found) : { text: '', buttons: [] }
  return {
    text: [
      `${isNew ? 'Watching ' : ''}${shortAddress(wallet)}\n${summarize(views).heading}.`,
      text,
      found.length ? '' : `${covers} ${OTHER_CHAINS}`,
      unread.length ? `${names(unread)} could not be checked completely. This is not an all-clear. I will try again within the hour.` : '',
      isNew ? 'From now on I only write when something affects this wallet. /list shows your wallets, /delete erases everything.' : '',
    ].filter(Boolean).join('\n\n'),
    buttons,
  }
}

export function alert(wallet: Address, found: Found[]): Message {
  const { text, buttons } = describe(wallet, found)
  return { text: `⚠️ A hacked contract can take tokens from ${shortAddress(wallet)}.\n\n${text}`, buttons }
}

export function reminder(wallet: Address, found: Found[], last: boolean): Message {
  const { text, buttons } = describe(wallet, found)
  return { text: `Reminder: a hacked contract can still take tokens from ${shortAddress(wallet)}.\n\n${text}${last ? '\n\nThis is the last reminder.' : ''}`, buttons }
}

export const cleared = (wallet: Address, gone: { name: string; contract: Address }[]): Message => ({
  text: gone.map(g => `✅ ${shortAddress(wallet)} no longer approves ${shortAddress(g.contract)} (${plain(g.name)}).`).join('\n'),
})

export const hacked = ({ slug, name }: { slug: string; name: string }): Message => ({
  text: `This is a hacked contract, not your wallet. It belongs to the ${plain(name)}.\n\nSend me your own wallet to see if it can still take your tokens.`,
  buttons: [[{ text: 'Evidence', url: `${SITE}/hacks/${slug}` }]],
})

export const full = (wallet: Address): Message => ({
  text: `I cannot watch more wallets right now, so I did not add this one. You can still check it yourself at any time: ${SITE}/check#${wallet}`,
})

export const welcome: Message = {
  text: 'Ajar tells you when a hacked contract can take tokens from your wallet.\n\nSend me a wallet address to start. I never ask you to connect a wallet, sign anything, or share a seed phrase or private key.',
}

// The command to press names the wallet by both ends of its address. A number would point at another wallet after a removal,
// and a command has 32 characters at most.
export const removeCommand = (wallet: Address) => `/remove_${wallet.slice(2, 10)}_${wallet.slice(-8)}`.toLowerCase()

export const list = (wallets: Address[], max: number): Message => ({
  text: `You watch ${wallets.length} of ${max} wallets.\n\n${wallets.map(w => `${w}\nStop: ${removeCommand(w)}`).join('\n\n')}\n\nSend me another address to add it. /check reads them now, /delete erases everything.`,
})
