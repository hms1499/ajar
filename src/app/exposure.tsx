import type { ReactNode } from 'react'
import { CHAINS, type ChainId } from '../chains.ts'
import { type ExposureView, formatDate, stolenText } from '../view.ts'
import { shortAddress } from '../report.ts'
import { ChainLogo, TokenLogo } from './logos.tsx'
import { label, link, mono } from './styles.ts'
import { Row } from './ui.tsx'

export type Found = ExposureView & { chainId: ChainId }

export const contractUrl = (e: Found) => `${CHAINS[e.chainId].chain.blockExplorers?.default.url}/address/${e.contract}`

export const HackHead = ({ hack: { name, date, stolen }, as: Heading = 'h2' }: { hack: Found; as?: 'h2' | 'p' }) => (
  <div className="flex flex-wrap items-baseline gap-x-3">
    <Heading className="text-heading">{name}</Heading>
    <p className="text-sm text-quiet">{formatDate(date)}, {stolenText(stolen)}</p>
  </div>
)

const Pair = ({ name, className = '', children }: { name: string; className?: string; children: ReactNode }) => (
  <div className={`min-w-0 ${className}`}><dt className={label}>{name}</dt><dd className="wrap-anywhere">{children}</dd></div>
)

// One open approval in one row: names over values. It is one line where the list has 42rem, two below that, and three on phones.
// The list around it is the `@container`. action: the button that closes the approval.
export const Exposure = ({ exposure: e, action }: { exposure: Found; action: ReactNode }) => (
  <Row tone={e.empty ? 'open' : 'now'} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 @2xl:grid-cols-[auto_10rem_minmax(0,1fr)_auto_auto] @2xl:gap-x-6">
    <span className="relative justify-self-start">
      <TokenLogo symbol={e.symbol} size={40} />
      <span className="absolute -right-1 -bottom-1 rounded-sm ring-2 ring-ground"><ChainLogo id={e.chainId} size={16} named /></span>
    </span>
    <dl className="contents">
      <Pair name="You hold">{e.held}</Pair>
      <Pair name="It can take" className="@max-2xl:order-1 @max-2xl:col-span-2 @max-md:col-span-3"><span className={e.empty ? '' : 'text-hot'}>{e.can}</span></Pair>
      <Pair name="Contract"><a className={`${link} ${mono}`} href={contractUrl(e)} title={e.contract} target="_blank" rel="noopener noreferrer">{shortAddress(e.contract)}</a></Pair>
    </dl>
    <div className="@max-2xl:order-2 @max-md:col-span-3 @max-md:*:w-full">{action}</div>
  </Row>
)
