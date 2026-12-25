import type { Address } from 'viem'
import { expect, test } from 'vitest'
import { toHacks } from '../src/hacks.ts'

const address: Address = '0x6F5587E191C8b222F634C78111F97c4851663ba4'
const incident = (slug: string, date: string, chainIds: (1 | 8453)[]) => ({
  slug, name: slug, date, description: '', stolen: 1, sources: [], contracts: chainIds.map(chainId => ({ chainId, address })),
})

test('lists hacks newest first, each chain once and in our order', () =>
  expect(toHacks([incident('old', '2025-01-01', [1]), incident('new', '2026-01-01', [8453, 1, 1])]).map(h => [h.slug, h.chains, h.contracts])).toEqual([
    ['new', [1, 8453], 3],
    ['old', [1], 1],
  ]))
