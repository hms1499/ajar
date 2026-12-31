import type { ReactNode } from 'react'
import { CHAINS, type ChainId } from '../chains.ts'
import { type ExposureView, formatDate, stolenText } from '../view.ts'
import { ChainLogo, TokenLogo } from './logos.tsx'
import { inset, link, mono } from './styles.ts'

export type Found = ExposureView & { chainId: ChainId }

export const HackHead = ({ hack: { name, date, stolen }, as: Heading = 'h2' }: { hack: Found; as?: 'h2' | 'p' }) => (
  <div className="flex flex-col gap-1">
    <Heading className="text-heading">{name}</Heading>
    <p className="text-soft">Hacked {formatDate(date)}, {stolenText(stolen)}</p>
  </div>
)

// One open approval: what can be taken, on which chain, and by which contract. action: the button that closes it.
export const Exposure = ({ exposure: e, action }: { exposure: Found; action: ReactNode }) => (
  <li className={`flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line py-4 ${inset}`}>
    <TokenLogo symbol={e.symbol} />
    <div className="min-w-0 flex-1 basis-60">
      <p className={`text-amount wrap-anywhere first-letter:uppercase ${e.empty ? '' : 'text-hot'}`}>{e.amount}</p>
      <p className="text-sm text-soft">{e.holding} {e.later}</p>
      <p className={`${mono} mt-1 flex items-start gap-2 text-quiet`}>
        <ChainLogo id={e.chainId} size={18} named />
        <a className={`${link} break-all`} href={`${CHAINS[e.chainId].chain.blockExplorers?.default.url}/address/${e.contract}`} target="_blank" rel="noopener noreferrer">{e.contract}</a>
      </p>
    </div>
    {action}
  </li>
)
