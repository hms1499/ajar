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

export type Lead = { id: string; key: string; protocol: string; posts: { id: string; author: string }[] }
type Token = Evidence['tokens'][number]
export const priceKey = (t: { chainId: ChainId; address: Address }) => `${t.chainId}:${t.address}`

const LLAMA: Record<ChainId, string> = { 1: 'ethereum', 10: 'optimism', 56: 'bsc', 137: 'polygon', 8453: 'base', 42161: 'arbitrum' }
const trusted = new Set(ACCOUNTS.map(a => a.toLowerCase()))
export const explorer = (chainId: ChainId) => CHAINS[chainId].chain.blockExplorers!.default.url
export const txUrl = (t: Evidence['transactions'][number]) => `${explorer(t.chainId)}/tx/${t.hash}`
const several = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`

// The price of each token on the day of the hack. A token that is not in the map has no known price.
export async function prices({ date, tokens }: Evidence): Promise<Map<string, number>> {
  const id = (t: Token) => `${LLAMA[t.chainId]}:${t.address}`
  const priced = tokens.filter(t => !t.nft)
  if (!priced.length) return new Map()
  try {
    const res = await fetch(`https://coins.llama.fi/prices/historical/${Date.parse(date) / 1000}/${priced.map(id).join(',')}`, { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
    const { coins }: { coins: Record<string, { price: number; confidence?: number }> } = await res.json()
    return new Map(priced.flatMap(t => {
      const coin = coins[id(t)]
      return coin && Number.isFinite(coin.price) && (coin.confidence ?? 0) >= 0.9 ? [[priceKey(t), coin.price]] : []
    }))
  } catch (error) {
    console.error('No prices.', error)
    return new Map()
  }
}

export function toHack(lead: Lead, e: Evidence, price: Map<string, number>, today: string): OwnHack {
  const names = new Intl.ListFormat('en').format([...new Set(e.contracts.map(c => CHAINS[c.chainId].name))])
  const usd = e.tokens.reduce((sum, t) => sum + Number(formatUnits(BigInt(t.amount), t.decimals)) * (price.get(priceKey(t)) ?? 0), 0)
  // Of the posts, only those of the project itself or of a security account we chose.
  const posts = lead.posts.filter(p => /^\w+$/.test(p.author) && /^\d+$/.test(p.id) && (p.author.toLowerCase() === lead.key || trusted.has(p.author.toLowerCase())))
  return {
    incident: {
      slug: `${lead.key.replaceAll('_', '-')}-${e.date}-${lead.id}`,
      name: `${cleanName(lead.protocol, e.contracts[0].address)} Hack`,
      date: e.date,
      checked: today,
      stolen: usd > 0 ? usd / 1e6 : null,
      description: [
        `On ${formatDate(e.date)}, old approvals to ${several(e.contracts.length, 'contract')} on ${names} were used to move tokens out of ${several(e.wallets, 'wallet')}, in transactions that their owners did not send.`,
        `We counted this on-chain in ${several(e.transactions.length, 'transaction')}.`,
        `Anyone who ever approved ${e.contracts.length === 1 ? 'this contract' : 'one of these contracts'} should revoke.`,
        ...(usd > 0 ? ['The amount stolen counts only tokens with a known price.'] : []),
      ].join(' '),
      sources: [...e.transactions.slice(0, 5).map(txUrl), ...posts.slice(0, 3).map(p => `https://x.com/${p.author}/status/${p.id}`)],
      contracts: e.contracts.map(({ chainId, address }) => ({ chainId, address })),
    },
    tokens: e.tokens.filter(t => !t.nft).map(({ chainId, address, symbol, decimals }) => ({ chainId, address, symbol, decimals })),
    nfts: e.contracts.flatMap(c => e.tokens.filter(t => t.nft && t.chainId === c.chainId).map(t => ({ chainId: c.chainId, contract: c.address, address: t.address, name: t.symbol }))),
  }
}

// What the site shows and what it hides. A hack that was taken off again is hidden, also when `npm run sync:own` had copied it into the build.
export async function ownerDecisions(db: Db): Promise<{ approved: OwnHack[]; hidden: string[] }> {
  const { rows } = await db.query('select hack, decision from proposals where hack is not null and decision is not null order by decided_at, lead_id')
  const approved = rows.filter(r => r.decision === 'approved').map(r => r.hack as OwnHack)
  return { approved, hidden: rows.filter(r => r.decision !== 'approved').map(r => r.hack.incident.slug) }
}
