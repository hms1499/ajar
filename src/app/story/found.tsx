'use client'
// How Ajar works, told with the one hack that it found by itself, in the way of the story: one sentence at a time, and a line that says how far it is.
// Everything here is in experiments/m1/ledger.md of the project, with its time. The three transactions came through Subnet 19 (experiments/velo/receipts.json).
import { type ReactNode, useEffect, useRef } from 'react'
import { Arrow, Contract, Lens, Linked, Mark, Person } from '../icons.tsx'
import { label, linkAlone, page } from '../styles.ts'
import { turn } from './story.ts'

type Stop = { who: string; by: string; when: string; title: string; text: string; tone?: 'hot' | 'subnet' | 'ours'; icon: ReactNode; more?: ReactNode }
const STOPS: Stop[] = [
  { who: 'The hack', by: '26 Dec', when: '26 Dec 2026', title: '730 wallets lose tokens in 10 seconds', text: 'Through old approvals to Velo Protocol, on BNB Chain.', tone: 'hot', icon: <Contract /> },
  { who: 'Desearch', by: 'Subnet 22', when: '29 Dec 2026, 02:26 UTC, Subnet 22', title: 'Desearch finds the reports on X', text: 'Our search runs every hour. This was its first find.', tone: 'subnet', icon: <Lens /> },
  { who: 'Harnyx', by: 'Subnet 67', when: 'Minutes later, Subnet 67', title: 'Harnyx names the contracts', text: 'It researches the report, and gives its sources.', tone: 'subnet', icon: <Contract /> },
  { who: 'blockmachine', by: 'Subnet 19', when: 'On the chain, Subnet 19', title: 'blockmachine reads the proof', text: 'Three transactions took the tokens. That day we checked them by hand. Since then Ajar does it by itself.', tone: 'subnet', icon: <Linked /> },
  { who: 'A person', by: 'Every time', when: 'Before anybody is warned', title: 'A person approves', text: 'Nothing we find gets on the list without that.', icon: <Person /> },
  {
    who: 'Ajar', by: '02:41 UTC', when: '29 Dec 2026, 02:41 UTC', title: '15 minutes after the search, it is on Ajar', text: 'The public list we also use did not have it a day later. One case, not a statistic.', tone: 'ours', icon: <Mark />,
    more: <a href="/hacks/velo-farm-bridge" className={`${linkAlone} self-start`}>See the Velo hack<Arrow /></a>,
  },
]

export function FoundVelo() {
  const track = useRef<HTMLElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const stops = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const box = track.current!
    const follow = () => {
      const { top, height } = box.getBoundingClientRect()
      const way = height - innerHeight
      const live = way > innerHeight // the question is .found in story.css
      const at = live ? Math.min(1, Math.max(0, (-top / way) * 1.06)) * STOPS.length : STOPS.length
      box.toggleAttribute('data-live', live)
      STOPS.forEach((_, i) => {
        const here = at - i // 0 when it is the turn of this stop, 1 when it is the next one's
        const { come, leave } = turn(here, !i, i === STOPS.length - 1)
        const said = words.current!.children[i] as HTMLElement
        said.style.opacity = live ? `${come * (1 - leave)}` : ''
        said.style.transform = live ? `translateY(${(1 - come) * 24 - leave * 24}px)` : ''
        said.style.pointerEvents = live && come * (1 - leave) < 0.5 ? 'none' : ''
        const stop = stops.current!.children[i] as HTMLElement
        stop.style.setProperty('--go', `${Math.min(1, Math.max(0, here))}`)
        stop.toggleAttribute('data-lit', !i || here > 0)
      })
    }
    follow()
    addEventListener('scroll', follow, { passive: true })
    addEventListener('resize', follow)
    return () => {
      removeEventListener('scroll', follow)
      removeEventListener('resize', follow)
    }
  }, [])
  return (
    <section ref={track} id="how" className="found">
      <div className={`found-stage ${page}`}>
        <h2 className="text-heading text-brand">How Ajar found the Velo hack</h2>
        <div ref={words} className="found-said">
          {STOPS.map(({ who, when, title, text, more }) => (
            <div key={who} className="flex flex-col gap-4">
              <p className="text-soft">{when}</p>
              <h3 className="text-display">{title}</h3>
              <p className="text-heading max-sm:text-amount">{text}</p>
              {more}
            </div>
          ))}
        </div>
        <ol ref={stops} aria-hidden="true" className="found-stops">
          {STOPS.map(({ who, by, tone, icon }) => (
            <li key={who}>
              <span className="found-dot" data-tone={tone}>{icon}</span>
              <span className="found-name"><span className={`block text-amount ${tone === 'subnet' ? 'text-brand' : ''}`}>{who}</span><span className={label}>{by}</span></span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
