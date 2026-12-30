import type { Address } from 'viem'
import incidents from '../data/incidents.json' with { type: 'json' }
import nfts from '../data/nfts.json' with { type: 'json' }
import own from '../data/own.json' with { type: 'json' }
import tokens from '../data/tokens.json' with { type: 'json' }
import { CHAIN_IDS, type ChainId } from './chains.ts'

export type Incident = {
  slug: string
  name: string
  date: string
  description: string
  stolen: number | null // in millions of US dollars, an estimate. null: unknown
  sources: string[]
  contracts: { chainId: ChainId; address: Address }[]
  checked?: string // the day we proved it on-chain. Only for a hack of data/own.json
}
export type Token = { chainId: ChainId; address: Address; symbol: string; decimals: number; nft?: true }
// A collection whose owners approved the hacked `contract`. `address` is the collection.
export type NftApproval = { chainId: ChainId; contract: Address; address: Address; name: string }
export type Dataset = { sourceCommit: string; listDate: string; incidents: Incident[]; skipped: string[]; tokens: Token[]; nfts: NftApproval[] }

// A hack we proved on-chain ourselves, with the tokens and NFT collections that were taken.
export type OwnHack = { incident: Incident; tokens: Token[]; nfts: NftApproval[] }

const key = (c: { chainId: number; address: string }) => `${c.chainId}:${c.address.toLowerCase()}`
const unique = <T>(list: T[], id: (item: T) => string): T[] => [...new Map(list.toReversed().map(item => [id(item), item])).values()].toReversed()

// The copy of the public list in this build. It never has the hacks of data/own.json.
export const publicList = incidents as Omit<Dataset, 'tokens' | 'nfts'>

// Adds the hacks we proved ourselves: those in data/own.json, then those the owner approved since. A contract is shown once, in the first entry that has it,
// so when the public list gets it, its entry is the one we show.
export function withOwn(list: Dataset, approved: OwnHack[] = [], hidden: string[] = []): Dataset {
  const shown = [...list.incidents]
  const seen = new Set(shown.flatMap(i => i.contracts.map(key)))
  let { listDate } = list
  for (const incident of [...(own.incidents as Incident[]).filter(i => !hidden.includes(i.slug)), ...approved.map(h => h.incident)]) {
    const contracts = incident.contracts.filter(c => !seen.has(key(c)))
    if (!contracts.length) continue
    for (const c of contracts) seen.add(key(c))
    shown.push({ ...incident, contracts })
    if (incident.checked! > listDate) listDate = incident.checked!
  }
  return {
    ...list,
    listDate,
    incidents: shown,
    tokens: unique([...list.tokens, ...(own.tokens as Token[]), ...approved.flatMap(h => h.tokens)], key),
    nfts: unique([...list.nfts, ...(own.nfts as NftApproval[]), ...approved.flatMap(h => h.nfts)], n => `${key(n)}:${n.contract.toLowerCase()}`),
  }
}

// `21 to 51`: a wallet can hold tokens we never ask about, so every all-clear says how many we do.
export function tokensPerChain({ tokens }: Pick<Dataset, 'tokens'>): string {
  const counts = CHAIN_IDS.map(id => tokens.filter(t => t.chainId === id).length)
  return `${Math.min(...counts)} to ${Math.max(...counts)}`
}
export const coverage = (data: Pick<Dataset, 'tokens'>) => `Ajar checks ${tokensPerChain(data)} common tokens on each chain, not every token.`

export const loadDataset = (): Dataset => withOwn({ ...publicList, tokens: tokens as Token[], nfts: nfts as NftApproval[] })
