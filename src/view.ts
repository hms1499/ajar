import { type Address, formatUnits, maxUint96 } from 'viem'
import { CHAINS, type ChainId } from './chains.ts'
import type { ChainResult, Exposure } from './check.ts'

export type ExposureView = {
  slug: string
  name: string
  date: string
  description: string
  stolen: number | null
  contract: Address
  asset: Address // the token, or the NFT collection
  symbol: string
  amount: string
  holding: string
  later: string
  held: string // the same facts for a row: names stand over them, so they are no sentences
  can: string
  revokeUrl: string
  empty: boolean // the wallet holds none of it now
}
export type ChainView = { chainId: ChainId; state: ChainResult['state']; incomplete: boolean; reads: number; backup: number; exposures: ExposureView[]; limited?: true; hack?: { slug: string; name: string } } // limited: we refused, because one network asked too often. hack: the address is a contract of this hack, and no wallet

// An empty answer never says that a project was not hacked.
export const NOT_LISTED = 'It can still have been hacked: we list only hacks that took tokens through old approvals, on six chains.'

// A copy of Revoke.cash is the usual trap after a hack, so this goes with every Revoke button.
export const REVOKE_NOTE =
  'Revoke opens Revoke.cash. You connect your wallet there and pay a small network fee. Fake copies appear after big hacks: before you connect, check that the address is revoke.cash, or type it yourself.'

// Digits are cut, never rounded up, and a small amount keeps four digits so it cannot read as zero.
export function formatAmount(raw: bigint, decimals: number): string {
  const [whole, fraction = ''] = formatUnits(raw, decimals).split('.')
  const kept = whole === '0' ? (fraction.match(/^0*\d{1,4}/)?.[0] ?? '') : fraction.slice(0, 2)
  const shown = kept.replace(/0+$/, '')
  return BigInt(whole).toLocaleString('en-US') + (shown && `.${shown}`)
}

export function viewExposure(wallet: Address, { chainId, incident, contract, token, allowance, balance }: Exposure): ExposureView {
  const { symbol, decimals } = token
  // An allowance of a quadrillion tokens or more is unlimited in practice. A smaller one is a real cap, unless it is the most that the token can store: UNI and COMP have 96 bits.
  const unlimited = allowance >= 10n ** BigInt(decimals + 15) || allowance === maxUint96
  const empty = balance === 0n
  const wording = token.nft
    ? {
        amount: `every ${symbol} NFT you own`,
        holding: balance === null ? 'We could not count what you hold.' : `You hold ${formatAmount(balance, 0)} now.`,
        later: 'Any you receive later are at risk.',
        can: empty ? `Any ${symbol} NFT you receive later` : `Every ${symbol} NFT, now and later`,
      }
    : {
        amount: unlimited ? `all your ${symbol}` : `up to ${formatAmount(allowance, decimals)} ${symbol}`,
        holding: balance === null ? 'Your balance could not be read.' : `You hold ${formatAmount(balance, decimals)} ${symbol} now.`,
        later: unlimited ? `Any ${symbol} you receive later is at risk.` : `This includes ${symbol} you receive later.`,
        can: unlimited ? (empty ? `Any ${symbol} you receive later` : `All your ${symbol}, now and later`) : `Up to ${formatAmount(allowance, decimals)} ${symbol}${empty ? ' you receive later' : ''}`,
      }
  return {
    slug: incident.slug,
    name: incident.name,
    date: incident.date,
    description: incident.description,
    stolen: incident.stolen,
    contract,
    asset: token.address,
    symbol,
    ...wording,
    held: balance === null ? 'Could not be read' : `${formatAmount(balance, token.nft ? 0 : decimals)} ${symbol}`,
    revokeUrl: `https://revoke.cash/address/${wallet}?chainId=${chainId}&spenderSearch=${contract}`,
    empty,
  }
}

export const toView = (wallet: Address, r: ChainResult): ChainView => ({
  chainId: r.chainId,
  state: r.state,
  incomplete: r.failed > 0,
  reads: r.checks - r.failed,
  backup: r.backup,
  exposures: r.exposures.map(e => viewExposure(wallet, e)),
})

// What can be taken today comes first. A balance that could not be read may be more than zero.
export const heldFirst = <T extends { empty: boolean }>(exposures: T[]): T[] => exposures.toSorted((a, b) => Number(a.empty) - Number(b.empty))

export function summarize(chains: ChainView[]): { tone: ChainView['state']; heading: string } {
  const hacks = new Set(chains.flatMap(c => c.exposures.map(e => e.slug))).size
  if (hacks) return { tone: 'exposed', heading: `This wallet is still exposed to ${hacks} past hack${hacks === 1 ? '' : 's'}` }
  const unknown = chains.filter(c => c.state === 'unknown').map(c => CHAINS[c.chainId].name)
  if (!unknown.length) return { tone: 'clear', heading: 'We found no hacked contract that can take your tokens' }
  if (unknown.length === chains.length) return { tone: 'unknown', heading: 'We could not check this wallet' }
  const names = new Intl.ListFormat('en').format(unknown)
  return { tone: 'unknown', heading: `We found nothing so far, but ${names} could not be checked` }
}

// Chains that we cannot speak for. One that answered only in part can have more than was found there.
export const unread = (chains: ChainView[]): ChainView[] => chains.filter(c => c.state === 'unknown' || c.incomplete)

// Approvals that are not there any more. A failed or partial answer proves nothing, so then none of them is.
export const goneSince = (before: ChainView, after: ChainView): ExposureView[] =>
  after.state === 'unknown' || after.incomplete
    ? []
    : before.exposures.filter(b => !after.exposures.some(a => a.contract === b.contract && a.asset === b.asset))

// The hacks that can take nothing any more. While a chain has not answered nobody can say that, so then it is none.
export const closedHacks = (gone: ExposureView[], left: ExposureView[], complete: boolean): string[] =>
  complete ? [...new Set(gone.map(g => g.slug))].filter(slug => !left.some(l => l.slug === slug)) : []

// After a revoke. The hack is named only when it is the only one that is gone, and nothing of it is left.
export function goneText(gone: ExposureView[], left: ExposureView[], complete: boolean): string {
  const [{ slug, name }] = gone
  if (gone.every(g => g.slug === slug) && closedHacks(gone, left, complete).length) {
    return `The ${name} can no longer take your ${new Intl.ListFormat('en').format(new Set(gone.map(g => g.symbol)))}`
  }
  return gone.length === 1 ? 'One open approval is gone' : `${gone.length} open approvals are gone`
}

// A hack with too many contracts is not read, so all we have of it is `arcadia-finance`.
export const nameOf = (slug: string) => slug.replace(/(^|-)([a-z])/g, (_, dash, first) => `${dash && ' '}${first.toUpperCase()}`)

// A transaction has no name, and its hash is longer than a line.
export function sourceOf(url: string): { name: string; kind: string } {
  const { hostname, pathname } = new URL(url)
  const host = hostname.replace(/^www\./, '')
  const hash = pathname.match(/^\/tx\/(0x[0-9a-f]{64})$/i)?.[1]
  if (hash) {
    const chain = Object.values(CHAINS).find(c => URL.parse(c.chain.blockExplorers?.default.url ?? '')?.hostname === hostname)
    return { name: `Transaction ${hash.slice(0, 6)}…${hash.slice(-4)}`, kind: chain ? `On ${chain.name}` : host }
  }
  const post = /^(x|twitter)\.com$/.test(host) && pathname.match(/^\/(\w+)\/status\/(\d{1,19})(?!\d)/)
  if (post) return { name: `@${post[1]} on X`, kind: formatTime(new Date(Number(BigInt(post[2]) >> 22n) + 1288834974657).toISOString()) }
  const archived = host === 'web.archive.org' && URL.parse(pathname.replace(/^\/web\/\w+\//, ''))
  return archived ? { name: archived.hostname.replace(/^www\./, ''), kind: 'Archived page' } : { name: host, kind: 'Web page' }
}

export function formatDate(date: string): string {
  const d = new Date(date)
  return `${d.getUTCDate()} ${d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })} ${d.getUTCFullYear()}`
}

// For server times, always in UTC: `29 Dec 2026, 04:02 UTC`.
export const formatTime = (at: string) => `${formatDate(at)}, ${new Date(at).toISOString().slice(11, 16)} UTC`

export function formatDuration(seconds: number): string {
  const whole = Math.round(seconds)
  return whole < 60 ? `${whole} s` : `${Math.floor(whole / 60)} min ${whole % 60} s`
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumSignificantDigits: 3 })

export const formatStolen = (millions: number | null) => (millions === null ? 'Unknown' : usd.format(millions * 1e6).replace('K', 'k'))
export const stolenText = (millions: number | null) => (millions === null ? 'amount unknown' : `${formatStolen(millions)} stolen`)

const count = (n: number) => n.toLocaleString('en-US')

export function readSummary(chains: ChainView[]): string {
  const reads = chains.reduce((sum, c) => sum + c.reads, 0)
  const backup = chains.reduce((sum, c) => sum + c.backup, 0)
  if (!reads) return 'No approvals could be read.'
  if (!backup) return `${count(reads)} approvals read live through Bittensor Subnet 19.`
  if (backup === reads) return `${count(reads)} approvals read live through PublicNode, because Bittensor Subnet 19 did not answer.`
  return `${count(reads)} approvals read live: ${count(reads - backup)} through Bittensor Subnet 19 and ${count(backup)} through PublicNode.`
}
