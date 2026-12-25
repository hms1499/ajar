import type { Address } from 'viem'
import { expect, test } from 'vitest'
import type { ChainId } from '../src/chains.ts'
import type { ChainResult, Exposure } from '../src/check.ts'
import { type ChainView, formatAmount, formatDate, summarize, toView } from '../src/view.ts'
import { parseWallet } from '../src/wallet.ts'

const W: Address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
const POD: Address = '0x6F5587E191C8b222F634C78111F97c4851663ba4'
const incident = { slug: 'pooltogether', name: 'PoolTogether Pod Hack', date: '2026-12-15', description: '', sources: [], contracts: [] }
const token = { chainId: 1 as const, address: POD, symbol: 'USDC', decimals: 6 }
const result = (allowance: bigint, balance: bigint | null, failed = 0): ChainResult => {
  const exposure: Exposure = { chainId: 1, incident, contract: POD, token, allowance, balance }
  return { chainId: 1, state: 'exposed', exposures: [exposure], checks: 1, failed }
}

test.each([
  ['a large amount is grouped and cut to two decimals', 9999998949107148075028785n, 18, '9,999,998.94'],
  ['a small amount is not rounded to zero', 1234n, 8, '0.00001234'],
  ['zero', 0n, 6, '0'],
  ['two decimals', 91_190_000n, 6, '91.19'],
  ['the smallest possible amount', 1n, 18, '0.000000000000000001'],
  ['a long small amount keeps four digits, cut not rounded', 123_456n, 8, '0.001234'],
  ['a whole number has no decimals', 500_000_000n, 6, '500'],
])('%s', (_label, raw, decimals, shown) => expect(formatAmount(raw, decimals)).toBe(shown))

test('a date reads the same in every time zone', () => expect(formatDate('2026-12-01')).toBe('1 December 2026'))

test('an unlimited approval covers everything, now and later', () =>
  expect(toView(W, result(2n ** 256n - 1n, 0n))).toEqual({
    chainId: 1,
    state: 'exposed',
    incomplete: false,
    exposures: [
      {
        slug: 'pooltogether',
        name: 'PoolTogether Pod Hack',
        date: '2026-12-15',
        contract: POD,
        symbol: 'USDC',
        amount: 'all your USDC',
        holding: 'You hold 0 USDC now.',
        later: 'Any USDC you receive later is at risk.',
        revokeUrl: `https://revoke.cash/address/${W}?chainId=1&spenderSearch=${POD}`,
      },
    ],
  }))

test('a capped approval is stated as its limit', () =>
  expect(toView(W, result(91_190_000n, 5_000_000n)).exposures[0]).toMatchObject({
    amount: 'up to 91.19 USDC',
    holding: 'You hold 5 USDC now.',
    later: 'This includes USDC you receive later.',
  }))

test('a balance that could not be read is stated, never shown as zero', () =>
  expect(toView(W, result(5n, null)).exposures[0].holding).toBe('Your balance could not be read.'))

test('an exposed chain with failed reads is marked incomplete', () => expect(toView(W, result(5n, 5n, 3)).incomplete).toBe(true))

test('the view can be sent as JSON', () => {
  const view = toView(W, result(5n, 5n))
  expect(JSON.parse(JSON.stringify(view))).toEqual(view)
})

const chain = (chainId: ChainId, state: ChainView['state'], slugs: string[] = []): ChainView => ({
  chainId,
  state,
  incomplete: false,
  exposures: slugs.map(slug => ({ ...toView(W, result(5n, 5n)).exposures[0], slug })),
})
const rest = [chain(56, 'clear'), chain(8453, 'clear'), chain(42161, 'clear')]

test.each<[string, ChainView[], ReturnType<typeof summarize>]>([
  ['two approvals of one hack count once', [chain(1, 'exposed', ['a', 'a']), ...rest], { tone: 'exposed', heading: 'This wallet is still exposed to 1 past hack' }],
  ['the same hack on two chains counts once', [chain(1, 'exposed', ['a']), chain(56, 'exposed', ['a'])], { tone: 'exposed', heading: 'This wallet is still exposed to 1 past hack' }],
  ['two hacks', [chain(1, 'exposed', ['a', 'b']), ...rest], { tone: 'exposed', heading: 'This wallet is still exposed to 2 past hacks' }],
  ['all clear', [chain(1, 'clear'), ...rest], { tone: 'clear', heading: 'No exposure found on any of the four chains' }],
  ['one chain not checked', [chain(1, 'clear'), chain(56, 'clear'), chain(8453, 'clear'), chain(42161, 'unknown')], { tone: 'unknown', heading: 'No exposure found so far, but Arbitrum could not be checked' }],
  ['two chains not checked', [chain(1, 'clear'), chain(56, 'clear'), chain(8453, 'unknown'), chain(42161, 'unknown')], { tone: 'unknown', heading: 'No exposure found so far, but Base and Arbitrum could not be checked' }],
  ['nothing checked', [chain(1, 'unknown'), chain(56, 'unknown'), chain(8453, 'unknown'), chain(42161, 'unknown')], { tone: 'unknown', heading: 'We could not check this wallet' }],
])('heading: %s', (_label, chains, expected) => expect(summarize(chains)).toEqual(expected))

test('accepts spaces around an address and lower case', () => expect(parseWallet(`  ${W.toLowerCase()}\n`)).toBe(W))

test.each([['a wrong checksum', '0xd8dA6BF26964aF9D7eEd9e03E53415D73aA96045'], ['an ENS name', 'vitalik.eth'], ['a transaction hash', `0x${'a'.repeat(64)}`], ['nothing', '']])(
  'rejects %s',
  (_label, input) => expect(parseWallet(input)).toBeNull(),
)
