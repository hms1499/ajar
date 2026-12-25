import type { Address } from 'viem'
import incidents from '../data/incidents.json' with { type: 'json' }
import nfts from '../data/nfts.json' with { type: 'json' }
import tokens from '../data/tokens.json' with { type: 'json' }
import type { ChainId } from './chains.ts'

export type Incident = {
  slug: string
  name: string
  date: string
  description: string
  stolen: number // in millions of US dollars, as estimated by the public list
  sources: string[]
  contracts: { chainId: ChainId; address: Address }[]
}
export type Token = { chainId: ChainId; address: Address; symbol: string; decimals: number; nft?: true }
// A collection whose owners approved the hacked `contract`. `address` is the collection.
export type NftApproval = { chainId: ChainId; contract: Address; address: Address; name: string }
export type Dataset = { sourceCommit: string; listDate: string; incidents: Incident[]; skipped: string[]; tokens: Token[]; nfts: NftApproval[] }

export const loadDataset = (): Dataset => ({ ...incidents, tokens, nfts }) as Dataset
