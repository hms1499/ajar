import type { Address } from 'viem'
import { expect, test } from 'vitest'
import { pickTokens, workingTokens } from '../scripts/sync-data.ts'
import type { Token } from '../src/data.ts'
import { toIncidents } from '../src/list.ts'

const A: Address = '0x6F5587E191C8b222F634C78111F97c4851663ba4'
const B: Address = '0x9F4C5D8d9BE360DF36E67F52aE55C1B137B4d0C4'
const raw = (o = {}) => ({ name: 'X', date: '2026-01-01', amount: 1.5, addresses: [{ chainId: 1, address: A }], ...o })
const token = (symbol: string, n: number): Token => ({ chainId: 1, address: `0x${String(n).padStart(40, 'A')}`, symbol, decimals: 18 })

test('drops incidents marked fixed', () =>
  expect(toIncidents([{ slug: 'x', raw: raw({ fixed: true }) }])).toEqual({ incidents: [], skipped: [] }))

test('keeps only contracts on our six chains', () => {
  const addresses = [{ chainId: 1, address: A }, { chainId: 43114, address: B }, { chainId: 137, address: B }, { chainId: 10, address: B }]
  expect(toIncidents([{ slug: 'x', raw: raw({ addresses }) }]).incidents).toEqual([
    { slug: 'x', name: 'X', date: '2026-01-01', description: '', stolen: 1.5, sources: [], contracts: [{ chainId: 1, address: A }, { chainId: 137, address: B }, { chainId: 10, address: B }] },
  ])
})

test('drops incidents that are only on other chains', () =>
  expect(toIncidents([{ slug: 'x', raw: raw({ addresses: [{ chainId: 43114, address: B }] }) }]).incidents).toEqual([]))

test('lists incidents with over 500 contracts as skipped, not silently dropped', () => {
  const addresses = Array(501).fill({ chainId: 8453, address: A })
  expect(toIncidents([{ slug: 'big', raw: raw({ addresses }) }])).toEqual({ incidents: [], skipped: ['big'] })
})

test('keeps the description and https sources only', () => {
  const metaArticleUrls = ['https://x.com/a/status/1', 'http://plain.example', 'javascript:alert(1)', 'not a url']
  const [incident] = toIncidents([{ slug: 'x', raw: raw({ description: 'What happened.', metaArticleUrls }) }]).incidents
  expect(incident).toMatchObject({ description: 'What happened.', sources: ['https://x.com/a/status/1'] })
})

test('ranks tokens by approvals and always keeps the core symbols', () => {
  const [DAI, PEPE, USDC] = [token('DAI', 1), token('PEPE', 2), token('USDC', 3)]
  const approvals = new Map([[PEPE.address.toLowerCase(), 9], [USDC.address.toLowerCase(), 5]])
  expect(pickTokens([], [DAI, PEPE, USDC], approvals, 2).map(t => t.symbol).sort()).toEqual(['DAI', 'USDC'])
})

test('leaves out tokens nobody approved recently unless they are core', () => {
  const [OLD, PEPE] = [token('OLD', 1), token('PEPE', 2)]
  expect(pickTokens([], [OLD, PEPE], new Map([[PEPE.address.toLowerCase(), 1]]), 50)).toEqual([PEPE])
})

test('keeps every token of the current list, and fills the free places with the most approved new ones', () => {
  const [DAI, AAVE, GONE, PEPE, UNI] = [token('DAI', 1), token('AAVE', 2), token('GONE', 3), token('PEPE', 4), token('UNI', 5)]
  const approvals = new Map([[PEPE.address.toLowerCase(), 9], [UNI.address.toLowerCase(), 5]])
  // Nobody approved AAVE in the sample, and the source no longer lists GONE.
  expect(pickTokens([DAI, AAVE, GONE], [DAI, AAVE, PEPE, UNI], approvals, 4).map(t => t.symbol)).toEqual(['DAI', 'AAVE', 'GONE', 'PEPE'])
})

test('a new core token goes in even when the list is full', () => {
  const [USDC, AAVE] = [token('USDC', 1), token('AAVE', 2)]
  expect(pickTokens([AAVE], [AAVE, USDC], new Map(), 1)).toEqual([USDC, AAVE])
})

const good = { status: 'success', result: 6 } as const
const bad = { status: 'failure' } as const

test('drops a token whose contract cannot be read and keeps the decimals from the chain', () => {
  const [USDC, ODD] = [token('USDC', 1), token('ODD', 2)]
  expect(workingTokens('Ethereum', [USDC, ODD], [good, good], [good, bad])).toEqual([{ ...USDC, decimals: 6 }])
})

test('refuses to continue when a core token cannot be read', () => {
  const [USDC, ODD] = [token('USDC', 1), token('ODD', 2)]
  expect(() => workingTokens('Ethereum', [USDC, ODD], [good, good], [bad, good])).toThrow('Ethereum: could not read USDC')
})

test('refuses to continue when nothing could be read', () =>
  expect(() => workingTokens('Base', [token('ODD', 1)], [bad], [bad])).toThrow('Base: could not read any token'))
