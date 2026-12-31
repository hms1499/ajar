import type { ReactNode } from 'react'
import type { State } from '../../status.ts'
import { inset, label, link } from '../styles.ts'
import { Figures, Panel, Skeleton } from '../ui.tsx'

export const SERVICES = [
  { subnet: 19, name: 'blockmachine', url: 'https://blockmachine.io', job: 'Reads approvals, balances and transactions on six chains.', without: 'If it does not answer a check, PublicNode does, and the result says so.' },
  { subnet: 22, name: 'Desearch', url: 'https://desearch.ai', job: 'Searches X every hour for reports of new hacks.', without: 'When it is busy we ask again, and after a lost hour the next search reaches back.' },
  { subnet: 67, name: 'Harnyx', url: 'https://harnyx.ai', job: 'Researches a report and names the hacked contract, with sources.', without: 'It proposes and never decides: we look for proof on the chain, and a person approves.' },
  { subnet: 75, name: 'Hippius', url: 'https://hippius.com', job: 'Keeps a locked record of every hack that we proved ourselves. Nobody can change it before its date, not even we.', without: 'If our database is down, the site reads these hacks from the record.' },
]
export const CHAIN_ROW = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6'
// blockmachine over the other three.
export const SERVICE_ROW = 'grid gap-4 lg:grid-cols-3 lg:*:first:col-span-3'
export const CHAIN_NUMBERS = 'flex flex-wrap justify-between gap-x-3 text-sm text-quiet'

// waiting: we have asked and do not know yet. The panel is then as large as it will be with the answer.
type Service = (typeof SERVICES)[number] & { state: State | 'waiting'; words: string; figures?: [string, string][] | null; children?: ReactNode }

// A full dot answers, an empty one does not or we do not know. The word beside it says which.
const DOTS: Record<Service['state'], string> = { working: 'bg-brand', partly: 'border border-ink', silent: 'border border-ink', unused: 'border border-ink', unknown: 'border border-ink', waiting: 'animate-wait bg-bar' }

// With children it has the whole width, and its figures stand in a row. Without, it is one of three side by side, and they stand in a list.
export function ServicePanel({ subnet, name, url, job, without, state, words, figures, children }: Service) {
  const head = (
    <div className="flex items-baseline justify-between gap-x-4">
      <h2 className="flex flex-wrap items-baseline gap-x-3 text-heading">{name} <span className={`${label} whitespace-nowrap`}>Subnet {subnet}</span></h2>
      <p className={`flex items-baseline gap-2 ${state === 'waiting' ? 'text-quiet' : 'font-medium'}`}><span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${DOTS[state]}`} />{words}</p>
    </div>
  )
  const row = 'flex items-baseline justify-between gap-4 border-t border-line py-2'
  return (
    <Panel tone={state === 'working' || state === 'waiting' ? 'plain' : 'unknown'} head={head} className="flex flex-col">
      <div className={`flex grow flex-col gap-5 py-5 ${inset}`}>
        <p className="text-soft">{job} {without} <a className={link} href={url} target="_blank" rel="noopener noreferrer">{url.replace('https://', '')}</a></p>
        {children}
        {state === 'waiting' ? (
          children ? (
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
              {[0, 1, 2, 3].map(i => <div key={i} className="flex h-11 flex-col justify-center gap-2"><Skeleton className="h-4 w-24" /><Skeleton className="h-3 w-32 max-w-full" /></div>)}
            </div>
          ) : (
            <div className="mt-auto">{[0, 1, 2].map(i => <div key={i} className={`${row} h-10 items-center`}><Skeleton className="h-3 w-24" /><Skeleton className="h-4 w-20" /></div>)}</div>
          )
        ) : !figures ? (
          <p className="text-sm text-quiet">Our records could not be read, so we cannot say how often it was called.</p>
        ) : children ? (
          <Figures figures={figures} className="grid grid-cols-2 lg:grid-cols-4" />
        ) : (
          <dl className="mt-auto">{figures.map(([term, value]) => <div key={term} className={row}><dt className={label}>{term}</dt><dd className="text-right font-medium">{value}</dd></div>)}</dl>
        )}
      </div>
    </Panel>
  )
}
