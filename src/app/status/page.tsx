import type { Metadata } from 'next'
import { connection } from 'next/server'
import { currentStatus, type State, states } from '../../status.ts'
import { formatDate, formatDuration, formatTime } from '../../view.ts'
import { Arrow } from '../icons.tsx'
import { button, main } from '../styles.ts'
import { ChainPanel, Notice, Panel, Section } from '../ui.tsx'
import { CHAIN_ROW, CHAIN_NUMBERS, SERVICE_ROW, ServicePanel, SERVICES } from './service.tsx'

export const metadata: Metadata = { title: 'Status', description: 'Which Bittensor subnets Ajar uses, whether they answer right now, and how often we called them.' }

const count = (n: number) => n.toLocaleString('en-US')
const time = (at: string | null) => (at ? formatTime(at) : 'Never yet')

function verdict(working: number): string {
  if (working === 4) return 'All four Bittensor subnets are working'
  if (!working) return 'No Bittensor subnet is confirmed working'
  return `${working} of 4 Bittensor subnets ${working === 1 ? 'is' : 'are'} confirmed working`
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
    <main className={main}>
      <div className="flex flex-col gap-3">
        <h1 className="text-title">{verdict(Object.values(state).filter(s => s === 'working').length)}</h1>
        <p className="text-soft">Checked {formatTime(at)}. Every number here is counted from real calls. We count calls and approvals, never wallets.</p>
      </div>

      <div className={SERVICE_ROW}>
        <ServicePanel
          {...SERVICES[0]}
          state={state.subnet19} words={state.subnet19 === 'partly' ? `${answering} of ${chains.length} chains answer` : WORDS[state.subnet19]}
          figures={subnet19 ? [
            ['Approvals read', count(subnet19.reads)],
            ['Answered by Subnet 19', subnet19.reads ? `${Math.floor(((subnet19.reads - subnet19.backup) / subnet19.reads) * 100)}%` : 'None yet'],
            ['Chain checks', count(subnet19.checks)],
            ['Counted since', subnet19.since ? formatTime(subnet19.since).split(',')[0] : 'Today'],
          ] : null}
        >
          <ul aria-label="Chains right now" className={CHAIN_ROW}>
            {chains.map(({ chainId, ms, block }) => (
              <ChainPanel key={chainId} id={chainId} tone={block === null ? 'unknown' : 'plain'} line={
                <span className={CHAIN_NUMBERS}>
                  {block === null ? 'No answer' : <><span><span className="max-sm:sr-only">Block </span>{count(block)}</span><span>{ms} ms</span></>}
                </span>
              } />
            ))}
          </ul>
        </ServicePanel>
        <ServicePanel
          {...SERVICES[1]}
          state={state.desearch} words={state.desearch === 'silent' ? 'No good search for two hours' : WORDS[state.desearch]}
          figures={desearch ? [
            ['Calls', count(desearch.calls)],
            ['Refused, then retried', count(desearch.refused)],
            ['Posts found', count(desearch.posts)],
            ['Last good search', time(desearch.lastGood)],
          ] : null}
        />
        <ServicePanel
          {...SERVICES[2]}
          state={state.harnyx} words={state.harnyx === 'silent' ? 'Its last task failed' : WORDS[state.harnyx]}
          figures={harnyx ? [
            ['Reports researched', `${harnyx.completed} of ${harnyx.asked}`],
            ['Usual time', harnyx.medianSeconds === null ? 'None yet' : formatDuration(harnyx.medianSeconds)],
            ['Last answer', time(harnyx.lastAnswer)],
          ] : null}
        />
        <ServicePanel
          {...SERVICES[3]}
          state={state.hippius} words={WORDS[state.hippius]}
          figures={[
            ['Hacks on record', record ? count(record.length) : state.hippius === 'unused' ? 'None yet' : 'Could not be read'],
            ...(newest ? [['Last written', time(newest.writtenAt)], ['Locked until', formatDate(newest.lockedUntil)]] as [string, string][] : []),
          ]}
        />
      </div>

      <Section title="Our own hourly jobs">
        {jobs ? (
          <ul className="border-t border-line">
            {jobs.map(j => (
              <li key={j.name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line py-3">
                <span>{j.name}</span>
                <span className="text-sm text-quiet">{j.due ? `${j.good} good ${j.good === 1 ? 'run' : 'runs'} in the last ${j.due === 1 ? 'full hour' : `${j.due} hours`}` : 'No full hour yet'}. Last good run: {time(j.lastGood)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Panel tone="unknown">Could not be read.</Panel>
        )}
      </Section>

      <Notice title="See them at work" action={<a href="/" className={button.secondary}>Check a wallet <Arrow /></a>}>
        Paste a wallet, and we read its approvals on six chains while you wait.
      </Notice>
    </main>
  )
}
