import { readFileSync } from 'node:fs'
import type { Address } from 'viem'
import type { ChainId } from './chains.ts'

export type Incident = {
  slug: string
  name: string
  date: string
  contracts: { chainId: ChainId; address: Address }[]
}
export type Token = { chainId: ChainId; address: Address; symbol: string; decimals: number }
export type Dataset = { sourceCommit: string; listDate: string; incidents: Incident[]; skipped: string[]; tokens: Token[] }

const read = (file: string) => JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8'))

export const loadDataset = (): Dataset => ({ ...read('incidents.json'), tokens: read('tokens.json') })
