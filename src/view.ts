import { type Address, formatUnits } from 'viem'
import { CHAINS, type ChainId } from './chains.ts'
import type { ChainResult, Exposure } from './check.ts'

export type ExposureView = {
  slug: string
  name: string
  date: string
  contract: Address
  symbol: string
  amount: string
  holding: string
  later: string
  revokeUrl: string
}
export type ChainView = { chainId: ChainId; state: ChainResult['state']; incomplete: boolean; exposures: ExposureView[] }

// Digits are cut, never rounded up, and a small amount keeps four digits so it cannot read as zero.
export function formatAmount(raw: bigint, decimals: number): string {
  const [whole, fraction = ''] = formatUnits(raw, decimals).split('.')
  const kept = whole === '0' ? (fraction.match(/^0*\d{1,4}/)?.[0] ?? '') : fraction.slice(0, 2)
  const shown = kept.replace(/0+$/, '')
  return BigInt(whole).toLocaleString('en-US') + (shown && `.${shown}`)
}

export function viewExposure(wallet: Address, { chainId, incident, contract, token, allowance, balance }: Exposure): ExposureView {
  const { symbol, decimals } = token
  // An allowance of a quadrillion tokens or more is unlimited in practice. A smaller one is a real cap.
  const unlimited = allowance >= 10n ** BigInt(decimals + 15)
  return {
    slug: incident.slug,
    name: incident.name,
    date: incident.date,
    contract,
    symbol,
    amount: unlimited ? `all your ${symbol}` : `up to ${formatAmount(allowance, decimals)} ${symbol}`,
    holding: balance === null ? 'Your balance could not be read.' : `You hold ${formatAmount(balance, decimals)} ${symbol} now.`,
    later: unlimited ? `Any ${symbol} you receive later is at risk.` : `This includes ${symbol} you receive later.`,
    revokeUrl: `https://revoke.cash/address/${wallet}?chainId=${chainId}&spenderSearch=${contract}`,
  }
}

export const toView = (wallet: Address, r: ChainResult): ChainView => ({
  chainId: r.chainId,
  state: r.state,
  incomplete: r.failed > 0,
  exposures: r.exposures.map(e => viewExposure(wallet, e)),
})

export function summarize(chains: ChainView[]): { tone: ChainView['state']; heading: string } {
  const hacks = new Set(chains.flatMap(c => c.exposures.map(e => e.slug))).size
  if (hacks) return { tone: 'exposed', heading: `This wallet is still exposed to ${hacks} past hack${hacks === 1 ? '' : 's'}` }
  const unknown = chains.filter(c => c.state === 'unknown').map(c => CHAINS[c.chainId].name)
  if (!unknown.length) return { tone: 'clear', heading: 'No exposure found on any of the four chains' }
  if (unknown.length === chains.length) return { tone: 'unknown', heading: 'We could not check this wallet' }
  const names = new Intl.ListFormat('en').format(unknown)
  return { tone: 'unknown', heading: `No exposure found so far, but ${names} could not be checked` }
}

export const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
