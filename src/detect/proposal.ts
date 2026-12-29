// Turns proof into an entry for the site. The text is a template with measured numbers. Only the project's name comes from the AI.
import type { Address } from 'viem'
import { formatUnits } from 'viem'
import { CHAINS, type ChainId } from '../chains.ts'
import type { OwnHack } from '../data.ts'
import type { Db } from '../db.ts'
import { cleanName } from '../names.ts'
import { formatDate } from '../view.ts'
import { ACCOUNTS } from './leads.ts'
import type { Evidence } from './prove.ts'

export type Lead = { key: string; protocol: string; posts: { id: string; author: string }[] }

const LLAMA: Record<ChainId, string> = { 1: 'ethereum', 56: 'bsc', 8453: 'base', 42161: 'arbitrum' }
const trusted = new Set(ACCOUNTS.map(a => a.toLowerCase()))
const several = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`

// The price of each token on the day of the hack. A token that is not in the map has no known price.
export async function prices({ chainId, date, tokens }: Evidence): Promise<Map<Address, number>> {
  const id = (address: Address) => `${LLAMA[chainId]}:${address}`
  const priced = tokens.filter(t => !t.nft)
  if (!priced.length) return new Map()
  try {
    const res = await fetch(`https://coins.llama.fi/prices/historical/${Date.parse(date) / 1000}/${priced.map(t => id(t.address)).join(',')}`, { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
    const { coins }: { coins: Record<string, { price: number; confidence?: number }> } = await res.json()
    return new Map(priced.flatMap(t => {
      const coin = coins[id(t.address)]
      return coin && Number.isFinite(coin.price) && (coin.confidence ?? 0) >= 0.9 ? [[t.address, coin.price]] : []
    }))
  } catch (error) {
    console.error('No prices.', error)
    return new Map()
  }
}

export function toHack(lead: Lead, e: Evidence, price: Map<Address, number>, today: string): OwnHack {
  const { chainId } = e
  const usd = e.tokens.reduce((sum, t) => sum + Number(formatUnits(BigInt(t.amount), t.decimals)) * (price.get(t.address) ?? 0), 0)
  const explorer = CHAINS[chainId].chain.blockExplorers!.default.url
  // Of the posts, only those of the project itself or of a security account we chose.
  const posts = lead.posts.filter(p => /^\w+$/.test(p.author) && /^\d+$/.test(p.id) && (p.author.toLowerCase() === lead.key || trusted.has(p.author.toLowerCase())))
  return {
    incident: {
      slug: `${lead.key.replaceAll('_', '-')}-${e.date}`,
      name: `${cleanName(lead.protocol, e.contracts[0].address)} Hack`,
      date: e.date,
      checked: today,
      stolen: usd > 0 ? usd / 1e6 : null,
      description: [
        `On ${formatDate(e.date)}, old approvals to ${several(e.contracts.length, 'contract')} on ${CHAINS[chainId].name} were used to move tokens out of ${several(e.wallets, 'wallet')}, in transactions that their owners did not send.`,
        `We counted this on-chain in ${several(e.transactions.length, 'transaction')}.`,
        `Anyone who ever approved ${e.contracts.length === 1 ? 'this contract' : 'one of these contracts'} should revoke.`,
        ...(usd > 0 ? ['The amount stolen counts only tokens with a known price.'] : []),
      ].join(' '),
      sources: [...e.transactions.slice(0, 5).map(hash => `${explorer}/tx/${hash}`), ...posts.slice(0, 3).map(p => `https://x.com/${p.author}/status/${p.id}`)],
      contracts: e.contracts.map(({ address }) => ({ chainId, address })),
    },
    tokens: e.tokens.filter(t => !t.nft).map(({ address, symbol, decimals }) => ({ chainId, address, symbol, decimals })),
    nfts: e.contracts.flatMap(c => e.tokens.filter(t => t.nft).map(t => ({ chainId, contract: c.address, address: t.address, name: t.symbol }))),
  }
}

export const approvedHacks = async (db: Db): Promise<OwnHack[]> =>
  (await db.query(`select hack from proposals where decision = 'approved' order by decided_at, lead_id`)).rows.map(r => r.hack)
