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

export type Filter = { name: string; chain?: ChainId }

// What is chosen on /hacks, as it stands in the address. It is after #, because somebody can paste a wallet into the field, and a browser never sends that part to a server.
export function readFilter(hash: string): Filter {
  const chosen = new URLSearchParams(hash.slice(1))
  return { name: chosen.get('find') ?? '', chain: CHAIN_IDS.find(id => String(id) === chosen.get('chain')) }
}
export function writeFilter({ name, chain }: Filter): string {
  const chosen = new URLSearchParams({ ...(name.trim() && { find: name }), ...(chain && { chain: String(chain) }) })
  return chosen.size ? `#${chosen}` : ''
}
