import Link from 'next/link'
import type { Hack } from '../hacks.ts'
import { formatDate, formatStolen } from '../view.ts'
import { ChainLogos } from './logos.tsx'
import { label } from './styles.ts'

const columns = 'md:grid md:grid-cols-[110px_minmax(0,1fr)_130px_90px_80px] md:items-center md:gap-4'

export const HackList = ({ hacks }: { hacks: Hack[] }) => (
  <div>
    <div aria-hidden="true" className={`hidden border-b border-line bg-surface px-3.5 py-2.5 ${columns} ${label}`}>
      <span>Date</span><span>Hack</span><span>Chains</span><span className="text-right">Contracts</span><span className="text-right">Stolen</span>
    </div>
    <ul>
      {hacks.map(h => (
        <li key={h.slug} className="border-b border-line">
          <Link href={`/hacks/${h.slug}`} prefetch={false} className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-1 py-3 transition-colors duration-150 hover:bg-surface md:min-h-11 md:px-3.5 md:py-2 ${columns}`}>
            <span className="order-3 text-sm text-quiet md:order-none md:text-body">{formatDate(h.date)}</span>
            <span className="order-1 min-w-0 flex-1 font-medium md:order-none">{h.name}</span>
            <span className="order-4 md:order-none"><ChainLogos ids={h.chains} /></span>
            <span className="order-5 ml-auto text-sm text-quiet md:order-none md:ml-0 md:text-right md:font-mono md:text-code md:text-ink">
              {h.contracts}<span className="md:sr-only"> contract{h.contracts === 1 ? '' : 's'}</span>
            </span>
            <span className="order-2 font-mono text-code md:order-none md:text-right">{formatStolen(h.stolen)}<span className="sr-only"> stolen</span></span>
            <span className="order-2 h-0 basis-full md:hidden" />
          </Link>
        </li>
      ))}
    </ul>
  </div>
)
