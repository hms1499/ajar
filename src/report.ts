import { type Address, formatUnits } from 'viem'
import { CHAINS } from './chains.ts'
import type { ChainResult, Exposure } from './check.ts'
import type { Dataset } from './data.ts'

export const shortAddress = (a: Address) => `${a.slice(0, 6)}…${a.slice(-4)}`

export const exitCode = (results: ChainResult[]): 0 | 1 | 2 =>
  results.some(r => r.state === 'exposed') ? 1 : results.some(r => r.state === 'unknown') ? 2 : 0

function describe(e: Exposure, wallet: Address, masked: boolean): string[] {
  const { symbol, decimals } = e.token
  // An allowance of a quadrillion tokens or more is unlimited in practice. A smaller one is a real cap.
  const unlimited = e.allowance >= 10n ** BigInt(decimals + 15)
  const amount = unlimited ? `all your ${symbol}` : `up to ${formatUnits(e.allowance, decimals)} ${symbol}`
  const holding = e.balance === null ? 'balance unknown' : `you hold ${formatUnits(e.balance, decimals)} now`
  return [
    `  ${e.incident.name}, ${e.incident.date}`,
    `  Contract ${e.contract} can take ${amount} (${holding}).`,
    unlimited ? `  Any ${symbol} you receive later is at risk.` : `  This includes ${symbol} you receive later.`,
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
  const masked = opts.maskWallet ?? false
  const incidents = `${data.incidents.length} incident${data.incidents.length === 1 ? '' : 's'}`
  const skipped = data.skipped.length ? `, other tokens, and ${data.skipped.join(', ')} (too many contracts)` : ' and other tokens'
  return [
    'StillExposed (proof of concept)',
    `Wallet ${masked ? shortAddress(wallet) : wallet}`,
    '',
    ...results.flatMap(r => describeChain(r, wallet, masked)),
    '',
    `Incident list: ${incidents}, as of ${data.listDate}.`,
    'Tokens: up to 50 common ones per chain, read through Bittensor Subnet 19, with a public RPC as backup.',
    `Not checked: NFT approvals, Permit2${skipped}.`,
  ].join('\n')
}
