// Every message of the bot. The texts are fixed here, and links go only to Revoke.cash and our own site.
import type { Address } from 'viem'
import { CHAINS, type ChainId } from '../chains.ts'
import { shortAddress } from '../report.ts'
import { type ChainView, type ExposureView, formatDate, heldFirst, summarize } from '../view.ts'
import type { Message } from './telegram.ts'

export const SITE = 'https://ajar-five.vercel.app'
const CONTRACTS = 5
const TOKENS = 3

export type Found = ExposureView & { chainId: ChainId }
export const contractKey = (c: { chainId: number; contract: string }) => `${c.chainId}:${c.contract.toLowerCase()}`

// Collections choose their own names, and Telegram turns "/word" and "@word" into something to press.
const plain = (text: string) => text.replace(/(?<!\w)[@/]+(?=\w)/g, '')
const names = (chains: ChainId[]) => new Intl.ListFormat('en').format(chains.map(id => CHAINS[id].name))

function describe(found: Found[]): Required<Message> {
  const contracts = [...Map.groupBy(heldFirst(found), contractKey).values()]
  const shown = contracts.slice(0, CONTRACTS)
  const parts = shown.map(tokens => {
    const [{ name, date, chainId, contract }] = tokens
    return [
      `${plain(name)}, ${formatDate(date)}, ${CHAINS[chainId].name}`,
      `Contract ${contract} can take:`,
      ...tokens.slice(0, TOKENS).map(t => plain(`- ${t.amount}. ${t.holding}`)),
      ...(tokens.length > TOKENS ? [`- and ${tokens.length - TOKENS} more`] : []),
    ].join('\n')
  })
  if (contracts.length > CONTRACTS) parts.push(`And ${contracts.length - CONTRACTS} more contracts. Check the wallet on ${SITE} to see all of them.`)
  return {
    text: `${parts.join('\n\n')}\n\nRevoke opens Revoke.cash. You connect your wallet there and pay a small network fee.`,
    buttons: shown.map(([e]) => [{ text: `Revoke ${shortAddress(e.contract)}`, url: e.revokeUrl }, { text: 'Evidence', url: `${SITE}/incidents/${e.slug}` }]),
  }
}

export function status(wallet: Address, views: ChainView[], found: Found[], isNew: boolean): Message {
  const unread = views.filter(v => v.state === 'unknown' || v.incomplete).map(v => v.chainId)
  const { text, buttons } = found.length ? describe(found) : { text: '', buttons: [] }
  return {
    text: [
      `${isNew ? 'Watching ' : ''}${shortAddress(wallet)}\n${summarize(views).heading}.`,
      text,
      unread.length ? `${names(unread)} could not be checked completely. This is not an all-clear. I will try again within the hour.` : '',
      isNew ? 'From now on I only write when something affects this wallet. /list shows your wallets, /delete erases everything.' : '',
    ].filter(Boolean).join('\n\n'),
    buttons,
  }
}

export function alert(wallet: Address, found: Found[]): Message {
  const { text, buttons } = describe(found)
  return { text: `⚠️ A hacked contract can take tokens from ${shortAddress(wallet)}.\n\n${text}`, buttons }
}

export function reminder(wallet: Address, found: Found[], last: boolean): Message {
  const { text, buttons } = describe(found)
  return { text: `Reminder: a hacked contract can still take tokens from ${shortAddress(wallet)}.\n\n${text}${last ? '\n\nThis is the last reminder.' : ''}`, buttons }
}

export const cleared = (wallet: Address, gone: { name: string; contract: Address }[]): Message => ({
  text: gone.map(g => `✅ ${shortAddress(wallet)} no longer approves ${shortAddress(g.contract)} (${plain(g.name)}).`).join('\n'),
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
