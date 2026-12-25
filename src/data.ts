import type { Address } from 'viem'
import incidents from '../data/incidents.json' with { type: 'json' }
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
export type Token = { chainId: ChainId; address: Address; symbol: string; decimals: number }
export type Dataset = { sourceCommit: string; listDate: string; incidents: Incident[]; skipped: string[]; tokens: Token[] }

export const loadDataset = (): Dataset => ({ ...incidents, tokens }) as Dataset
