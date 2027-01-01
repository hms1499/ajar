import type { Address } from 'viem'
import { expect, test } from 'vitest'
import type { ChainId } from '../src/chains.ts'
import type { ChainResult, Exposure } from '../src/check.ts'
import { type ChainView, formatAmount, formatDate, formatStolen, heldFirst, nameOf, readSummary, sourceOf, summarize, toView, unread } from '../src/view.ts'
import { parseWallet } from '../src/wallet.ts'

const W: Address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
const POD: Address = '0x6F5587E191C8b222F634C78111F97c4851663ba4'
const incident = { slug: 'pooltogether', name: 'PoolTogether Pod Hack', date: '2026-12-15', description: 'What happened.', stolen: 0.165, sources: [], contracts: [] }
const token = { chainId: 1 as const, address: POD, symbol: 'USDC', decimals: 6 }
const result = (allowance: bigint, balance: bigint | null, failed = 0): ChainResult => {
  const exposure: Exposure = { chainId: 1, incident, contract: POD, token, allowance, balance }
  return { chainId: 1, state: 'exposed', exposures: [exposure], checks: 10, failed, backup: 4 }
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

test('a date reads the same in every time zone', () => {
  expect(formatDate('2026-12-01')).toBe('1 Dec 2026')
  expect(formatDate('2026-09-24')).toBe('24 Sep 2026')
})

test('an unlimited approval covers everything, now and later', () =>
  expect(toView(W, result(2n ** 256n - 1n, 0n))).toEqual({
    chainId: 1,
    state: 'exposed',
    incomplete: false,
    reads: 10,
    backup: 4,
    exposures: [
      {
        slug: 'pooltogether',
        name: 'PoolTogether Pod Hack',
        date: '2026-12-15',
        description: 'What happened.',
        stolen: 0.165,
        contract: POD,
        asset: POD,
        symbol: 'USDC',
        amount: 'all your USDC',
        holding: 'You hold 0 USDC now.',
        later: 'Any USDC you receive later is at risk.',
        held: '0 USDC',
        can: 'Any USDC you receive later',
        revokeUrl: `https://revoke.cash/address/${W}?chainId=1&spenderSearch=${POD}`,
        empty: true,
      },
    ],
  }))

test('a capped approval is stated as its limit', () =>
  expect(toView(W, result(91_190_000n, 5_000_000n)).exposures[0]).toMatchObject({
    amount: 'up to 91.19 USDC',
    holding: 'You hold 5 USDC now.',
    later: 'This includes USDC you receive later.',
    held: '5 USDC',
    can: 'Up to 91.19 USDC',
  }))

// UNI and COMP store 96 bits, so this is what they answer after an approval without a limit.
test('the most that a token can store is no limit', () => {
  const uni = { ...token, symbol: 'UNI', decimals: 18 }
  const view = toView(W, { ...result(0n, 0n), exposures: [{ chainId: 1, incident, contract: POD, token: uni, allowance: 2n ** 96n - 1n, balance: 5n * 10n ** 18n }] })
  expect(view.exposures[0]).toMatchObject({ amount: 'all your UNI', later: 'Any UNI you receive later is at risk.', can: 'All your UNI, now and later' })
})

test('a balance that could not be read is stated, never shown as zero', () =>
  expect(toView(W, result(2n ** 256n - 1n, null)).exposures[0]).toMatchObject({ holding: 'Your balance could not be read.', held: 'Could not be read', can: 'All your USDC, now and later' }))

test('a capped approval of a wallet that holds none is about what comes later', () =>
  expect(toView(W, result(91_190_000n, 0n)).exposures[0].can).toBe('Up to 91.19 USDC you receive later'))

test('an exposed chain with failed reads is marked incomplete', () => expect(toView(W, result(5n, 5n, 3)).incomplete).toBe(true))

const apes = (n: number, balance: bigint | null): Exposure => ({
  chainId: 1,
  incident,
  contract: POD,
  token: { chainId: 1, address: `0x${String(n).padStart(40, '0')}`, symbol: 'Apes', decimals: 0, nft: true },
  allowance: 1n,
  balance,
})
const nftView = (...exposures: Exposure[]) => toView(W, { ...result(1n, 0n), exposures }).exposures

test('an NFT approval covers the whole collection, now and later', () =>
  expect(nftView(apes(1, 2n))[0]).toMatchObject({
    symbol: 'Apes',
    amount: 'every Apes NFT you own',
    holding: 'You hold 2 now.',
    later: 'Any you receive later are at risk.',
    held: '2 Apes',
    can: 'Every Apes NFT, now and later',
  }))

test('an NFT count that could not be read is stated, never shown as zero', () =>
  expect(nftView(apes(1, null))[0].holding).toBe('We could not count what you hold.'))

test('what the wallet holds now, or may hold, comes before what it does not', () =>
  expect(heldFirst(nftView(apes(1, 0n), apes(2, 5n), apes(3, null))).map(e => e.asset.at(-1))).toEqual(['2', '3', '1']))

test('a token held on another chain is not hidden behind empty NFT approvals', () => {
  const usdc = toView(W, result(5n, 5n)).exposures[0]
  const all = [...nftView(...Array.from({ length: 12 }, (_, i) => apes(i, 0n))), usdc]
  expect(heldFirst(all)[0]).toBe(usdc)
})

test('two collections with the same name stay two exposures', () =>
  expect(new Set(nftView(apes(1, 0n), apes(2, 0n)).map(e => e.asset)).size).toBe(2))

test('the view can be sent as JSON', () => {
  const view = toView(W, result(5n, 5n))
  expect(JSON.parse(JSON.stringify(view))).toEqual(view)
})

const chain = (chainId: ChainId, state: ChainView['state'], slugs: string[] = []): ChainView => ({
  chainId,
  state,
  incomplete: false,
  reads: 1000,
  backup: 0,
  exposures: slugs.map(slug => ({ ...toView(W, result(5n, 5n)).exposures[0], slug })),
})
const rest = [chain(10, 'clear'), chain(56, 'clear'), chain(137, 'clear'), chain(8453, 'clear'), chain(42161, 'clear')]

test.each<[string, ChainView[], ReturnType<typeof summarize>]>([
  ['two approvals of one hack count once', [chain(1, 'exposed', ['a', 'a']), ...rest], { tone: 'exposed', heading: 'This wallet is still exposed to 1 past hack' }],
  ['the same hack on two chains counts once', [chain(1, 'exposed', ['a']), chain(56, 'exposed', ['a'])], { tone: 'exposed', heading: 'This wallet is still exposed to 1 past hack' }],
  ['two hacks', [chain(1, 'exposed', ['a', 'b']), ...rest], { tone: 'exposed', heading: 'This wallet is still exposed to 2 past hacks' }],
  ['all clear', [chain(1, 'clear'), ...rest], { tone: 'clear', heading: 'We found no hacked contract that can take your tokens' }],
  ['one chain not checked', [chain(1, 'clear'), chain(56, 'clear'), chain(8453, 'clear'), chain(42161, 'unknown')], { tone: 'unknown', heading: 'We found nothing so far, but Arbitrum could not be checked' }],
  ['two chains not checked', [chain(1, 'clear'), chain(56, 'clear'), chain(8453, 'unknown'), chain(42161, 'unknown')], { tone: 'unknown', heading: 'We found nothing so far, but Base and Arbitrum could not be checked' }],
  ['nothing checked', [chain(1, 'unknown'), chain(56, 'unknown'), chain(8453, 'unknown'), chain(42161, 'unknown')], { tone: 'unknown', heading: 'We could not check this wallet' }],
])('heading: %s', (_label, chains, expected) => expect(summarize(chains)).toEqual(expected))

test('a chain that was read only in part counts as not read, also when something was found there', () => {
  const partly = { ...chain(10, 'exposed', ['a']), incomplete: true }
  expect(unread([chain(1, 'clear'), chain(56, 'exposed', ['b']), partly, chain(137, 'unknown')]).map(c => c.chainId)).toEqual([10, 137])
})

test('accepts spaces around an address and lower case', () => expect(parseWallet(`  ${W.toLowerCase()}\n`)).toBe(W))

// Without small letters there is no checksum, as without capitals.
test('accepts an address in capitals', () => {
  expect(parseWallet(`0x${W.slice(2).toUpperCase()}`)).toBe(W)
  expect(parseWallet(W.toUpperCase())).toBe(W)
})

test.each([['a wrong checksum', '0xd8dA6BF26964aF9D7eEd9e03E53415D73aA96045'], ['an ENS name', 'vitalik.eth'], ['a transaction hash', `0x${'a'.repeat(64)}`], ['nothing', '']])(
  'rejects %s',
  (_label, input) => expect(parseWallet(input)).toBeNull(),
)

test.each([[3.2, '$3.2M'], [1.42, '$1.42M'], [0.165, '$165k'], [0.007, '$7k'], [331.4, '$331M'], [13.43, '$13.4M'], [0.0004, '$400']])('%s million is shown as %s', (millions, shown) =>
  expect(formatStolen(millions)).toBe(shown),
)

test('names Subnet 19 alone only when it answered everything', () => {
  const [a, b] = [chain(1, 'clear'), chain(56, 'clear')]
  expect(readSummary([a, b])).toBe('2,000 approvals read live through Bittensor Subnet 19.')
  expect(readSummary([a, { ...b, backup: 400 }])).toBe('2,000 approvals read live: 1,600 through Bittensor Subnet 19 and 400 through PublicNode.')
  expect(readSummary([{ ...a, backup: 1000 }])).toBe('1,000 approvals read live through PublicNode, because Bittensor Subnet 19 did not answer.')
})

test('reads that failed are not counted as read', () => {
  expect(toView(W, result(5n, 5n, 3)).reads).toBe(7)
  expect(readSummary([{ ...chain(1, 'unknown'), reads: 0 }])).toBe('No approvals could be read.')
})

test('a hack that is only a slug in the list gets a name that can be read', () => {
  expect(nameOf('arcadia-finance')).toBe('Arcadia Finance')
  expect(nameOf('1inch')).toBe('1inch')
})

test('a source says who wrote it and when, or on which chain it is', () => {
  const tx = `0x589f${'a'.repeat(56)}2247`
  expect(sourceOf(`https://bscscan.com/tx/${tx}`)).toEqual({ name: 'Transaction 0x589f…2247', kind: 'On BNB Chain' })
  expect(sourceOf(`https://optimistic.etherscan.io/tx/${tx}`).kind).toBe('On Optimism') // the one of Ethereum is a part of its name
  expect(sourceOf(`https://blockscan.example/tx/${tx}`).kind).toBe('blockscan.example')
  expect(sourceOf('https://x.com/blockaid_/status/2136048626380034170')).toEqual({ name: '@blockaid_ on X', kind: '24 Dec 2026, 10:37 UTC' })
  expect(sourceOf('https://www.theblock.co/post/126072/defi-protocol')).toEqual({ name: 'theblock.co', kind: 'Web page' })
  expect(sourceOf('https://web.archive.org/web/20221214005715/https://badger.com/technical-post-mortem')).toEqual({ name: 'badger.com', kind: 'Archived page' })
})

// The list comes from outside, so an odd link must not take the page down.
test('a link that only looks like a post or a copy is a web page', () => {
  for (const url of ['https://x.com/a/status/99999999999999999999999999', 'https://x.com/a', 'https://web.archive.org/web/2022/https://[']) expect(sourceOf(url).kind).toBe('Web page')
})
