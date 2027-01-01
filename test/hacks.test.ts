import type { Address } from 'viem'
import { expect, test } from 'vitest'
import { findHacks, hackOf, readFilter, toHacks, writeFilter } from '../src/hacks.ts'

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
  expect(names('hack sushi')).toEqual(['SushiSwap Hack']) // every word, in any order, as in the search with Ctrl K
  expect(names('sushi velo')).toEqual([])
})

// Who reads about a hack has the address of the contract, and "not on our list" would be wrong.
test('a hack is found by the address of one of its contracts, in any case', () => {
  const other: Address = '0x9F4C5D8d9BE360DF36E67F52aE55C1B137B4d0C4'
  const pod = incident('Pod', '2026-12-15', [1, 8453])
  const list = [pod, { ...incident('Velo', '2026-02-01', [8453]), contracts: [{ chainId: 8453 as const, address: other }] }]
  const names = (text: string, chain?: 1 | 8453) => findHacks(toHacks(list), text, chain).map(h => h.name)
  expect(names(` ${address} `)).toEqual(['Pod'])
  expect(names(address.toLowerCase())).toEqual(['Pod'])
  expect(names(other, 1)).toEqual([])
  expect(names('0x')).toEqual([]) // only a whole address, or the first two letters would match every hack
  expect(hackOf(list, address.toLowerCase() as Address)).toBe(pod)
  expect(hackOf(list, '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045')).toBeUndefined()
})

test('what is chosen on the list stands in the address, and comes back from it', () => {
  for (const filter of [{ name: '' }, { name: 'magic eden / limit' }, { name: 'a&b#c', chain: 56 as const }, { name: '', chain: 8453 as const }]) {
    expect(readFilter(writeFilter(filter))).toEqual({ chain: undefined, ...filter })
  }
  expect(writeFilter({ name: ' ' })).toBe('')
  expect(writeFilter({ name: 'velo', chain: 56 })).toMatch(/^#/) // after #, because somebody can paste a wallet here
  expect(readFilter('#chain=999')).toEqual({ name: '', chain: undefined }) // an address can come from anybody
})
