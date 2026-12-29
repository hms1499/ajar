import type { Address } from 'viem'
import incidents from '../data/incidents.json' with { type: 'json' }
import nfts from '../data/nfts.json' with { type: 'json' }
import own from '../data/own.json' with { type: 'json' }
import tokens from '../data/tokens.json' with { type: 'json' }
import type { ChainId } from './chains.ts'

export type Incident = {
  slug: string
  name: string
  date: string
  description: string
  stolen: number // in millions of US dollars, an estimate
  sources: string[]
  contracts: { chainId: ChainId; address: Address }[]
  checked?: string // the day we proved it on-chain. Only for a hack of data/own.json
}
export type Token = { chainId: ChainId; address: Address; symbol: string; decimals: number; nft?: true }
// A collection whose owners approved the hacked `contract`. `address` is the collection.
export type NftApproval = { chainId: ChainId; contract: Address; address: Address; name: string }
export type Dataset = { sourceCommit: string; listDate: string; incidents: Incident[]; skipped: string[]; tokens: Token[]; nfts: NftApproval[] }

const key = (c: { chainId: number; address: string }) => `${c.chainId}:${c.address.toLowerCase()}`

// The copy of the public list in this build. It never has the hacks of data/own.json.
export const publicList = incidents as Omit<Dataset, 'tokens' | 'nfts'>

// Adds the hacks we proved on-chain ourselves. Once the public list has a contract, its entry is the one we show.
export function withOwn<T extends Pick<Dataset, 'incidents' | 'listDate'>>(list: T): T {
  const listed = new Set(list.incidents.flatMap(i => i.contracts.map(key)))
  const added = (own.incidents as Incident[])
    .map(i => ({ ...i, contracts: i.contracts.filter(c => !listed.has(key(c))) }))
    .filter(i => i.contracts.length)
  const listDate = [list.listDate, ...added.map(i => i.checked!)].sort().at(-1)!
  return { ...list, listDate, incidents: [...list.incidents, ...added] }
}

const listedTokens = new Set(tokens.map(key))

export const loadDataset = (): Dataset =>
  ({ ...withOwn(publicList), tokens: [...tokens, ...own.tokens.filter(t => !listedTokens.has(key(t)))], nfts }) as Dataset
