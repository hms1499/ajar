import { CHAIN_IDS, type ChainId } from './chains.ts'
import type { Incident } from './data.ts'

export type Hack = { slug: string; name: string; date: string; stolen: number | null; chains: ChainId[]; contracts: number }

export const toHacks = (incidents: Incident[]): Hack[] =>
  incidents
    .map(({ slug, name, date, stolen, contracts }) => ({
      slug,
      name,
      date,
      stolen,
      chains: CHAIN_IDS.filter(id => contracts.some(c => c.chainId === id)),
      contracts: contracts.length,
    }))
    .sort((a, b) => b.date.localeCompare(a.date))

export const findHacks = (hacks: Hack[], name: string, chain?: ChainId): Hack[] =>
  hacks.filter(h => h.name.toLowerCase().includes(name.trim().toLowerCase()) && (!chain || h.chains.includes(chain)))
