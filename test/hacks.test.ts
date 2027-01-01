import type { Address } from 'viem'
import { expect, test } from 'vitest'
import { findHacks, readFilter, toHacks, writeFilter } from '../src/hacks.ts'

const address: Address = '0x6F5587E191C8b222F634C78111F97c4851663ba4'
const incident = (slug: string, date: string, chainIds: (1 | 8453)[]) => ({
  slug, name: slug, date, description: '', stolen: 1, sources: [], contracts: chainIds.map(chainId => ({ chainId, address })),
})

test('lists hacks newest first, each chain once and in our order', () =>
  expect(toHacks([incident('old', '2025-01-01', [1]), incident('new', '2026-01-01', [8453, 1, 1])]).map(h => [h.slug, h.chains, h.contracts])).toEqual([
    ['new', [1, 8453], 3],
    ['old', [1], 1],
  ]))

test('the list can be narrowed by a part of the name, by a chain, or by both', () => {
  const hacks = toHacks([incident('SushiSwap Hack', '2025-01-01', [1]), incident('Swap0x Hack', '2026-01-01', [8453]), incident('Velo', '2026-02-01', [8453])])
  const names = (name: string, chain?: 1 | 8453) => findHacks(hacks, name, chain).map(h => h.name)
  expect(names('')).toHaveLength(3)
  expect(names('  sWaP ')).toEqual(['Swap0x Hack', 'SushiSwap Hack'])
  expect(names('', 8453)).toEqual(['Velo', 'Swap0x Hack'])
  expect(names('swap', 1)).toEqual(['SushiSwap Hack'])
  expect(names('nothing')).toEqual([])
})

test('what is chosen on the list stands in the address, and comes back from it', () => {
  for (const filter of [{ name: '' }, { name: 'magic eden / limit' }, { name: 'a&b#c', chain: 56 as const }, { name: '', chain: 8453 as const }]) {
    expect(readFilter(writeFilter(filter))).toEqual({ chain: undefined, ...filter })
  }
  expect(writeFilter({ name: ' ' })).toBe('')
  expect(writeFilter({ name: 'velo', chain: 56 })).toMatch(/^#/) // after #, because somebody can paste a wallet here
  expect(readFilter('#chain=999')).toEqual({ name: '', chain: undefined }) // an address can come from anybody
})
