import { type Address, formatUnits } from 'viem'
import { CHAINS } from './chains.ts'
import type { ChainResult, Exposure } from './check.ts'
import type { Dataset } from './data.ts'

export const shortAddress = (a: Address) => `${a.slice(0, 6)}…${a.slice(-4)}`

export const exitCode = (results: ChainResult[]): 0 | 1 | 2 =>
  results.some(r => r.state === 'exposed') ? 1 : results.some(r => r.state === 'unknown') ? 2 : 0

function describe(e: Exposure, wallet: Address, masked: boolean): string[] {
  const { symbol, decimals } = e.token
  // Without a balance to compare, treat an allowance of a quadrillion tokens or more as "all".
  const takesAll = e.allowance >= (e.balance ?? 10n ** BigInt(decimals + 15))
  const amount = takesAll ? `all your ${symbol}` : `up to ${formatUnits(e.allowance, decimals)} ${symbol}`
  const holding = e.balance === null ? 'balance unknown' : `you hold ${formatUnits(e.balance, decimals)} now`
  return [
    `  ${e.incident.name}, ${e.incident.date}`,
    `  Contract ${e.contract} can take ${amount} (${holding}).`,
    ...(takesAll ? [`  Any ${symbol} you receive later is at risk.`] : []),
    ...(masked ? [] : [`  Revoke: https://revoke.cash/address/${wallet}?chainId=${e.chainId}&spenderSearch=${e.contract}`]),
  ]
}

function describeChain(r: ChainResult, wallet: Address, masked: boolean): string[] {
  const name = CHAINS[r.chainId].name.padEnd(11)
  if (r.state === 'clear') return [`${name}no exposure found`]
  if (r.state === 'unknown') return [`${name}COULD NOT CHECK. This is NOT an all-clear.`]
  return [
    `${name}EXPOSED`,
    ...r.exposures.flatMap(e => describe(e, wallet, masked)),
    ...(r.failed ? ['  Some checks failed, so there may be more.'] : []),
  ]
}

export function formatReport(wallet: Address, results: ChainResult[], data: Dataset, opts: { maskWallet?: boolean } = {}) {
  const incidents = `${data.incidents.length} incident${data.incidents.length === 1 ? '' : 's'}`
  const skipped = data.skipped.length ? `, other tokens, and ${data.skipped.join(', ')} (too many contracts)` : ' and other tokens'
  return [
    'StillExposed (proof of concept)',
    `Wallet ${shortAddress(wallet)}`,
    '',
    ...results.flatMap(r => describeChain(r, wallet, opts.maskWallet ?? false)),
    '',
    `Checked ${incidents} and up to 50 common tokens per chain through Bittensor Subnet 19.`,
    `Not checked: NFT approvals, Permit2${skipped}.`,
  ].join('\n')
}
