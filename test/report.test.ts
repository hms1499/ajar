import type { Address } from 'viem'
import { expect, test } from 'vitest'
import { CHAIN_IDS } from '../src/chains.ts'
import type { ChainResult, Exposure } from '../src/check.ts'
import type { Dataset } from '../src/data.ts'
import { exitCode, formatReport, shortAddress } from '../src/report.ts'

const W: Address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
const POD: Address = '0x6F5587E191C8b222F634C78111F97c4851663ba4'
const incident = { slug: 'pooltogether', name: 'PoolTogether Pod Hack', date: '2026-12-15', description: '', stolen: 1, sources: [], contracts: [{ chainId: 1 as const, address: POD }] }
const token = { chainId: 1 as const, address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' as Address, symbol: 'USDC', decimals: 6 }
const data: Dataset = { sourceCommit: 'c', listDate: '2026-12-18', incidents: [incident], skipped: ['arcadia-finance'], tokens: [token], nfts: [] }

const exposure = (allowance: bigint, balance: bigint | null): Exposure => ({ chainId: 1, incident, contract: POD, token, allowance, balance })
const clear: ChainResult[] = CHAIN_IDS.map(chainId => ({ chainId, state: 'clear', exposures: [], checks: 1, failed: 0, backup: 0 }))
const withEth = (eth: Partial<ChainResult>): ChainResult[] => [{ ...clear[0], ...eth }, ...clear.slice(1)]
const exposed = (allowance: bigint, balance: bigint | null, failed = 0) =>
  withEth({ state: 'exposed', exposures: [exposure(allowance, balance)], failed })
const unknown = withEth({ state: 'unknown', failed: 1 })
const report = (r: ChainResult[], opts?: { maskWallet?: boolean }) => formatReport(W, r, data, opts)

test('prints the full report for one exposed and one failed chain', () => {
  const results = exposed(10n ** 25n, 0n)
  results[5] = { ...results[5], state: 'unknown', failed: 1 }
  expect(report(results)).toBe(`Ajar (proof of concept)
Wallet ${W}

Ethereum   EXPOSED
  PoolTogether Pod Hack, 2026-12-15
  Contract ${POD} can take all your USDC.
  You hold 0 USDC now. Any USDC you receive later is at risk.
  Revoke: https://revoke.cash/address/${W}?chainId=1&spenderSearch=${POD}
Optimism   no exposure found
BNB Chain  no exposure found
Polygon    no exposure found
Base       no exposure found
Arbitrum   COULD NOT CHECK. This is NOT an all-clear.

Incident list: 1 incident, as of 2026-12-18.
Tokens: about 50 common ones per chain, read through Bittensor Subnet 19, with a public RPC as backup.
Not checked: NFT approvals on other chains than Ethereum, less common NFT collections, approvals of a single NFT, Permit2, other tokens, and arcadia-finance (too many contracts).
Ajar does not read other chains yet, such as Avalanche, Unichain and Fantom.`)
})

test.each([['an empty wallet', 0n, '0'], ['a smaller balance', 5_000_000n, '5'], ['a larger balance', 100_000_000n, '100']])(
  'a limited approval is stated as its limit for %s',
  (_label, balance, shown) => {
    const text = report(exposed(91_186_476n, balance))
    expect(text).toContain('can take up to 91.18 USDC.')
    expect(text).toContain(`You hold ${shown} USDC now.`)
    expect(text).toContain('This includes USDC you receive later.')
    expect(text).not.toContain('all your')
    expect(text).not.toContain('Any USDC')
  },
)

test('a missing balance is stated, with the amount the contract may take', () =>
  expect(report(exposed(2_000_000n, null))).toContain('can take up to 2 USDC.\n  Your balance could not be read.'))

test('a huge allowance with a missing balance does not print a meaningless number', () =>
  expect(report(exposed(2n ** 256n - 1n, null))).toContain('can take all your USDC.\n  Your balance could not be read.'))

test('an exposed chain with failed reads warns that there may be more', () => {
  const warning = 'Some checks failed, so there may be more.'
  expect(report(exposed(5n, 5n, 3))).toContain(warning)
  expect(report(exposed(5n, 5n, 0))).not.toContain(warning)
})

test('never tells the user a wallet is safe', () => {
  for (const results of [clear, unknown, exposed(5n, 5n)]) expect(report(results)).not.toMatch(/\bsafe\b/i)
})

test('masking hides the wallet everywhere, including the revoke link', () => {
  const text = report(exposed(5n, 5n), { maskWallet: true })
  expect(text.toLowerCase()).not.toContain(W.toLowerCase())
  expect(text).not.toContain('Revoke:')
  expect(text).toContain('Wallet 0xd8dA…6045')
})

test('shows the full wallet so a mistake in the middle can be seen', () => expect(report(clear)).toContain(`Wallet ${W}`))

test('shortens an address to its first and last four characters', () => expect(shortAddress(POD)).toBe('0x6F55…3ba4'))

test('exit code is 1 for exposed, 2 for unknown and 0 for neither', () => {
  const both = exposed(5n, 5n)
  both[1] = { ...both[1], state: 'unknown' }
  expect([clear, unknown, exposed(5n, 5n), both].map(exitCode)).toEqual([0, 2, 1, 1])
})
