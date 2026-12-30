import type { Metadata } from 'next'
import { connection } from 'next/server'
import type { ReactNode } from 'react'
import { CHAINS } from '../../chains.ts'
import { currentStatus, type State, states } from '../../status.ts'
import { formatDate, formatDuration, formatTime } from '../../view.ts'
import { ChainLogo } from '../logos.tsx'
import { label, link, page } from '../styles.ts'

export const metadata: Metadata = { title: 'Status', description: 'Which Bittensor subnets Ajar uses, whether they answer right now, and how often we called them.' }

const count = (n: number) => n.toLocaleString('en-US')
const time = (at: string | null) => (at ? formatTime(at) : 'Never yet')

function verdict(working: number): string {
  if (working === 4) return 'All four Bittensor subnets are working'
  if (!working) return 'No Bittensor subnet is confirmed working'
  return `${working} of 4 Bittensor subnets ${working === 1 ? 'is' : 'are'} confirmed working`
}

type Service = { subnet: number; name: string; url: string; job: string; without: string; state: State; words: string; figures: [string, string][] | null; children?: ReactNode }

function ServicePanel({ subnet, name, url, job, without, state, words, figures, children }: Service) {
  const good = state === 'working'
  return (
    <section className={`rounded-lg border ${good ? 'border-line' : 'border-dashed border-ink'}`}>
      <div className={`flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 rounded-t-lg border-b px-5 py-4 sm:px-6 ${good ? 'border-line bg-surface' : 'border-dashed border-ink bg-warn-tint'}`}>
        <h2 className="text-heading">{name} <span className={`${label} ml-1 whitespace-nowrap`}>Subnet {subnet}</span></h2>
        <p className="font-medium">{words}</p>
      </div>
      <div className="flex flex-col gap-5 px-5 py-5 sm:px-6">
        <p className="max-w-[80ch] text-soft">{job} {without} <a className={link} href={url} target="_blank" rel="noopener noreferrer">{url.replace('https://', '')}</a></p>
        {children}
        {figures ? (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
            {figures.map(([term, value]) => (
              <div key={term} className="flex flex-col-reverse justify-end">
                <dt className={label}>{term}</dt>
                <dd className="text-lg font-medium tracking-tight">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-quiet">Our records could not be read, so we cannot say how often it was called.</p>
        )}
      </div>
    </section>
  )
}

const WORDS: Record<State, string> = { working: 'Working', partly: '', silent: 'Does not answer', unused: 'Not used yet', unknown: 'Could not be read' }

export default async function Page() {
  await connection() // a status from an earlier visit would be worth nothing
  const { at, chains, history, record } = await currentStatus()
  const state = states(chains, history, record)
  const { subnet19, desearch, harnyx, jobs } = history ?? {}
  const newest = record?.toSorted((a, b) => a.writtenAt.localeCompare(b.writtenAt)).at(-1)
  const answering = chains.filter(c => c.block !== null).length

  return (
    <main className={`${page} flex flex-col gap-8 py-9 sm:py-12`}>
      <div className="flex max-w-[72ch] flex-col gap-3">
        <h1 className="text-title">{verdict(Object.values(state).filter(s => s === 'working').length)}</h1>
        <p className="text-soft">Checked {formatTime(at)}. Every number here is counted from real calls. We count calls and approvals, never wallets.</p>
      </div>

      <ServicePanel
        subnet={19} name="blockmachine" url="https://blockmachine.io"
        job="Reads approvals, balances and transactions on six chains."
        without="If it does not answer a check, PublicNode does, and the result says so."
        state={state.subnet19} words={state.subnet19 === 'partly' ? `${answering} of ${chains.length} chains answer` : WORDS[state.subnet19]}
        figures={subnet19 ? [
          ['Approvals read', count(subnet19.reads)],
          ['Answered by Subnet 19', subnet19.reads ? `${Math.floor(((subnet19.reads - subnet19.backup) / subnet19.reads) * 100)}%` : 'None yet'],
          ['Chain checks', count(subnet19.checks)],
          ['Counted since', subnet19.since ? formatTime(subnet19.since).split(',')[0] : 'Today'],
        ] : null}
      >
        <ul aria-label="Chains right now" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {chains.map(({ chainId, ms, block }) => (
            <li key={chainId} className={`flex flex-col gap-1.5 rounded-lg border p-3.5 sm:px-4 ${block === null ? 'border-dashed border-ink bg-warn-tint' : 'border-line'}`}>
              <span className="flex items-center gap-2 font-medium"><ChainLogo id={chainId} />{CHAINS[chainId].name}</span>
              <span className="flex flex-wrap justify-between gap-x-3 font-mono text-xs text-quiet">
                {block === null ? 'No answer' : <><span>Block {count(block)}</span><span>{ms} ms</span></>}
              </span>
            </li>
          ))}
        </ul>
      </ServicePanel>

      <ServicePanel
        subnet={22} name="Desearch" url="https://desearch.ai"
        job="Searches X every hour for reports of new hacks."
        without="When it is busy we ask again, and after a lost hour the next search reaches back."
        state={state.desearch} words={state.desearch === 'silent' ? 'No good search for two hours' : WORDS[state.desearch]}
        figures={desearch ? [
          ['Calls', count(desearch.calls)],
          ['Refused, then retried', count(desearch.refused)],
          ['Posts found', count(desearch.posts)],
          ['Last good search', time(desearch.lastGood)],
        ] : null}
      />

      <ServicePanel
        subnet={67} name="Harnyx" url="https://harnyx.ai"
        job="Researches a report and names the hacked contract, with sources."
        without="It proposes and never decides: we look for proof on the chain, and a person approves."
        state={state.harnyx} words={state.harnyx === 'silent' ? 'Its last task failed' : WORDS[state.harnyx]}
        figures={harnyx ? [
          ['Reports researched', `${harnyx.completed} of ${harnyx.asked}`],
          ['Usual time', harnyx.medianSeconds === null ? 'None yet' : formatDuration(harnyx.medianSeconds)],
          ['Last answer', time(harnyx.lastAnswer)],
        ] : null}
      />

      <ServicePanel
        subnet={75} name="Hippius" url="https://hippius.com"
        job="Keeps a locked record of every hack that we proved ourselves. Nobody can change it before its date, not even we."
        without="If our database is down, the site reads these hacks from the record."
        state={state.hippius} words={WORDS[state.hippius]}
        figures={[
          ['Hacks on record', record ? count(record.length) : state.hippius === 'unused' ? 'None yet' : 'Could not be read'],
          ...(newest ? [['Last written', time(newest.writtenAt)], ['Locked until', formatDate(newest.lockedUntil)]] as [string, string][] : []),
        ]}
      />

      <section className="flex flex-col gap-4">
        <h2 className="text-heading">Our own hourly jobs</h2>
        {jobs ? (
          <ul className="border-t border-line">
            {jobs.map(j => (
              <li key={j.name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line py-3">
                <span className="font-medium">{j.name}</span>
                <span className="text-sm text-quiet">{j.due ? `${j.good} good ${j.good === 1 ? 'run' : 'runs'} in the last ${j.due === 1 ? 'full hour' : `${j.due} hours`}` : 'No full hour yet'}. Last good run: {time(j.lastGood)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-ink bg-warn-tint p-5">Could not be read.</p>
        )}
      </section>
    </main>
  )
}
