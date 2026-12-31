// How Ajar works, told with the one hack that it found by itself: who did what, from the hack to the list, all at once.
// Everything here is in experiments/m1/ledger.md of the project, with its time. The three transactions came through Subnet 19 (experiments/velo/receipts.json).
import type { ReactNode } from 'react'
import { Arrow, Contract, Lens, Linked, Mark, Person } from '../icons.tsx'
import { Part } from '../landing.tsx'
import { label, linkAlone } from '../styles.ts'

const TONES = {
  hot: 'border-hot bg-hot text-on-hot',
  subnet: 'border-brand text-brand',
  person: 'border-ink',
  ours: 'border-ours bg-ours [--ground:var(--ours)] [--ink:var(--on-ours)]', // the door in it is drawn in ink on ground
}
type Stop = { who: string; by: string; text: string; tone: keyof typeof TONES; icon: ReactNode }
const STOPS: Stop[] = [
  { who: 'The hack', by: '26 Dec 2026', text: '730 wallets lose tokens in 10 seconds, through old approvals to Velo Protocol.', tone: 'hot', icon: <Contract /> },
  { who: 'Desearch', by: 'Subnet 22, 02:26 UTC', text: 'Finds the reports on X. Our search runs every hour, and this was its first find.', tone: 'subnet', icon: <Lens /> },
  { who: 'Harnyx', by: 'Subnet 67, minutes later', text: 'Researches the report and names the contracts, with its sources.', tone: 'subnet', icon: <Contract /> },
  { who: 'blockmachine', by: 'Subnet 19, on the chain', text: 'Reads the proof. That day we checked it by hand. Since then Ajar does it by itself.', tone: 'subnet', icon: <Linked /> },
  { who: 'A person', by: 'Every time', text: 'Approves it. Nothing we find gets on the list without that.', tone: 'person', icon: <Person /> },
  { who: 'Ajar', by: '02:41 UTC', text: 'Lists it. The public list we also use did not have it a day later.', tone: 'ours', icon: <Mark /> },
]

export const FoundVelo = () => (
  <Part id="how" title="How Ajar found the Velo hack" text="On 29 Dec 2026 it was on Ajar 15 minutes after our search found it. One case, not a statistic.">
    <ol className="grid lg:grid-cols-6">
      {STOPS.map(({ who, by, text, tone, icon }) => (
        <li key={who} className="group/stop relative flex gap-4 pb-8 last:pb-0 lg:flex-col lg:pr-6 lg:pb-0">
          {/* The way to the next one: down on phones, across on wide screens. */}
          <span aria-hidden="true" className="absolute top-12 bottom-0 left-6 w-px bg-edge group-last/stop:hidden lg:top-6 lg:right-0 lg:bottom-auto lg:left-12 lg:h-px lg:w-auto" />
          <span aria-hidden="true" className={`grid size-12 shrink-0 place-items-center rounded-full border ${TONES[tone]}`}>{icon}</span>
          <div className="flex flex-col gap-1">
            <h3 className={`text-amount ${tone === 'subnet' ? 'text-brand' : ''}`}>{who}</h3>
            <p className={label}>{by}</p>
            <p className="text-soft">{text}</p>
          </div>
        </li>
      ))}
    </ol>
    <a href="/hacks/velo-farm-bridge" className={`${linkAlone} self-start`}>See the Velo hack<Arrow /></a>
  </Part>
)
