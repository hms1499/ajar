import type { Address } from 'viem'
import { CHAINS, OTHER_CHAINS } from './chains.ts'
import type { ChainResult, Exposure } from './check.ts'
import { type Dataset, tokensPerChain } from './data.ts'
import { viewExposure } from './view.ts'

export const shortAddress = (a: Address) => `${a.slice(0, 6)}…${a.slice(-4)}`

export const exitCode = (results: ChainResult[]): 0 | 1 | 2 =>
  results.some(r => r.state === 'exposed') ? 1 : results.some(r => r.state === 'unknown') ? 2 : 0

function describe(e: Exposure, wallet: Address, masked: boolean): string[] {
  const v = viewExposure(wallet, e)
  return [
    `  ${v.name}, ${v.date}`,
    `  Contract ${v.contract} can take ${v.amount}.`,
    `  ${v.holding} ${v.later}`,
    ...(masked ? [] : [`  Revoke: ${v.revokeUrl}`]),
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
    'Ajar (proof of concept)',
    `Wallet ${masked ? shortAddress(wallet) : wallet}`,
    '',
    ...results.flatMap(r => describeChain(r, wallet, masked)),
    '',
    `Incident list: ${incidents}, as of ${data.listDate}.`,
    `Tokens: ${tokensPerChain(data)} common ones per chain, read through Bittensor Subnet 19, with a public RPC as backup.`,
    `Not checked: NFT approvals on other chains than Ethereum, less common NFT collections, approvals of a single NFT, Permit2${skipped}.`,
    OTHER_CHAINS,
  ].join('\n')
}
