// What stands on the home page under the first screen. Every part is one picture and as few words as it needs.
// Every number here is counted, and says when.
// The parts tell one story, in the order of page.tsx: a thief came through an open door, why it was open, that it keeps happening, who watches, and your own door.
import type { CSSProperties, ReactNode } from 'react'
import { alert } from '../alerts/messages.ts'
import { CHAIN_IDS } from '../chains.ts'
import { REVOKE_NOTE } from '../view.ts'
import { Exposure, type Found, HackHead } from './exposure.tsx'
import { Arrow, Contract, Down, External, Person } from './icons.tsx'
import { InView } from './in-view.tsx'
import { ChainLogo } from './logos.tsx'
import { SERVICES } from './status/service.tsx'
import { button, inset, label, link, linkAlone } from './styles.ts'
import { Bar, Panel } from './ui.tsx'

const at = (ms: number) => ({ '--wait': `${ms}ms` }) as CSSProperties // when a part of a picture plays

export const MADE_UP = '0x1234567890123456789012345678901234567890'

export const Part = ({ id, title, text, className = '', children }: { id?: string; title: string; text?: string; className?: string; children: ReactNode }) => (
  <section id={id} className={`flex min-w-0 flex-col gap-6 ${className}`}>
    <div className="flex flex-col gap-2">
      <h2 className="text-title">{title}</h2>
      {text && <p className="text-soft">{text}</p>}
    </div>
    {children}
  </section>
)

// Counted with `npm run demo` on 30 December 2026, and with the scan of 25 December 2026. docs/running.md says how. Count again before you change a date.
const LOST = 55
const DAYS = [['15 Dec 2026', LOST, 'wallets lose USDC'], ['30 Dec 2026', 53, 'still exposed']] as const

export const TwoDays = () => (
  <section className="grid items-center gap-x-12 gap-y-6 lg:grid-cols-[1fr_2fr]">
    <h2 className="text-display">Two weeks later, almost nothing had changed</h2>
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-4">
        {DAYS.map(([day, wallets, what]) => (
          <li key={day} className="grid items-center gap-x-6 gap-y-2 sm:grid-cols-[6rem_1fr]">
            <span className={label}>{day}</span>
            <Bar share={wallets / LOST}><span className="text-heading">{wallets}</span> <span>{what}</span></Bar>
          </li>
        ))}
      </ol>
      <p className={label}>PoolTogether Pod Hack. It is not the only one: on 25 Dec 2026, 86,537 NFT approvals to hacked contracts were open on Ethereum, in the collections we cover.</p>
    </div>
  </section>
)

// Two parties and the approval between them. The words of the card say what the picture shows.
const LINKS = {
  open: { line: 'play-draw origin-left border-ink', end: 'border-ink text-ink' },
  hacked: { line: 'play-turn border-hot [--was-line:var(--ink)]', end: 'play-turn border-hot bg-hot text-on-hot [--was-line:var(--ink)] [--was:transparent]' },
  gone: { line: 'play-turn border-dashed border-edge', end: 'play-turn border-dashed border-edge text-quiet' },
}
function Link({ state }: { state: keyof typeof LINKS }) {
  const { line, end } = LINKS[state]
  const token = <img src="/tokens/USDC.svg" width={20} height={20} alt="" className="rounded-full" />
  return (
    <div aria-hidden="true" className="flex min-h-26 items-start text-center text-sm">
      <div className="flex w-16 flex-col items-center gap-2"><span className="relative grid size-14 place-items-center rounded-full border border-ink bg-ground"><Person />{state !== 'hacked' && <span className="absolute -right-1 -bottom-1">{token}</span>}</span>You</div>
      <div className="relative flex h-14 flex-1 items-center">
        <div className={`w-full border-t ${line}`} />
        {state === 'hacked' && [0, 1, 2].map(i => <span key={i} className="play-flow absolute top-1/2 -translate-1/2" style={{ left: `${20 + i * 30}%`, ...at(200 + i * 400) }}>{token}</span>)}
        {state === 'gone' && <span className="play-draw absolute inset-x-1/3 h-2 bg-surface" />}
      </div>
      <div className="flex w-16 flex-col items-center gap-2"><span className={`grid size-14 place-items-center rounded-full border ${end}`}><Contract /></span>{state === 'hacked' ? 'Hacked contract' : 'Contract'}</div>
    </div>
  )
}

// turn: side by side, one card plays after the other. On phones each plays when it comes.
const RISK = [
  { state: 'open', turn: '', title: 'You approve an app', text: 'Its contract may now move your USDC. This never expires.' },
  { state: 'hacked', turn: 'md:[--turn:500ms]', title: 'Years later it is hacked', text: 'The approval still works, now for the thief.' },
  { state: 'gone', turn: 'md:[--turn:1000ms]', title: 'You revoke', text: 'This contract can no longer take your USDC.' },
] as const

export const Risk = () => (
  <Part title="Why the door was open" text="You open it yourself when you approve an app, and it does not close by itself.">
    <ol className="grid gap-4 md:grid-cols-3">
      {RISK.map(({ state, turn, title, text }) => (
        <li key={state} className="flex">
          <InView className={`flex flex-1 *:flex-1 ${turn}`}>
            <Panel tone={state === 'hacked' ? 'now' : 'plain'} className={`flex flex-col gap-6 ${state === 'hacked' ? 'play-turn [--was-line:var(--line)] [--was:var(--surface)]' : ''}`}>
              <Link state={state} />
              <div className="flex flex-col gap-1">
                <h3 className="text-amount">{title}</h3>
                <p className="text-soft">{text}</p>
              </div>
            </Panel>
          </InView>
        </li>
      ))}
    </ol>
  </Part>
)

// The hacks are real, the wallet is made up. What is `inert` is a picture, made of the parts of the real page, so it always looks like it.
// The link lies over all of it, so a press on any part of the picture leads to the example.
export const Tells = ({ example }: { example: Found[] }) => (
  <Part title="Ajar shows you which doors are open" text="Which hacked contract can take what from you. You close it on Revoke.cash.">
    <InView className="relative flex flex-col gap-4">
      <div inert className="grid gap-6 md:grid-cols-2 lg:gap-x-12">
        {example.map(e => <div key={e.slug} className="flex min-w-0 flex-col gap-2"><HackHead hack={e} as="p" /><ul className="@container"><Exposure exposure={e} action={<span className={`play-come [--wait:600ms] ${e.empty ? button.dense : button.danger}`}>Revoke<External /></span>} /></ul></div>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-12">
        <p className={label}>The hacks are real. The wallet is made up.</p>
        <a href="/check#example" className={`${linkAlone} after:absolute after:inset-0`}>See an example result<Arrow /></a>
      </div>
    </InView>
  </Part>
)

// What only Ajar does for free, so it has the colour of the door. bot: the name of our bot.
export const Alerts = ({ example, bot }: { example: Found[]; bot: string }) => (
  <Panel tone="ours" className="grid items-center gap-x-12 gap-y-6 md:grid-cols-2">
    <div className="flex flex-col items-start gap-4">
      <h2 className="text-title">Hear about the next hack</h2>
      <p>We look at your wallet every hour. Our bot writes only when a hacked contract can take something from it. Free.</p>
      <a href="/alerts" className={button.onOurs}>Get alerts on Telegram <Arrow /></a>
    </div>
    <InView className="min-w-0 text-ink"><div inert>
      <Panel className="play-come bg-ground [--by:2rem] [--wait:200ms]" head={<p className="flex flex-wrap items-baseline gap-x-3"><span className="text-heading">Telegram</span><span className="text-sm text-quiet">@{bot}</span></p>}>
        <p className={`${inset} max-h-52 max-w-none overflow-hidden mask-b-from-60% pt-4 text-sm wrap-anywhere whitespace-pre-line`}>{alert(MADE_UP, example.slice(0, 1)).text}</p>
      </Panel>
    </div></InView>
  </Panel>
)

// All of it is in the README and in data/own.json, with the day on which it was counted.
const VELO = [['26 Dec 2026', '730 wallets lose tokens in 10 seconds'], ['29 Dec 2026', 'Our search finds the reports on X'], ['15 minutes later', 'It is on Ajar, proven on the chain'], ['The same day', '580 of the 730 are still open']]

export const Velo = () => (
  <Part title="A hack we found ourselves">
    <InView>
      <ol className="grid md:grid-cols-4">
        {VELO.map(([when, what], i) => (
          <li key={when} className="relative flex flex-col gap-1 pb-6 pl-6 last:pb-0 md:pt-6 md:pr-6 md:pb-0 md:pl-0" style={at(i * 300)}>
            {i < VELO.length - 1 && <span aria-hidden="true" className="play-draw absolute top-0 left-0 origin-top-left bg-edge max-md:h-full max-md:w-px max-md:[--from:1_0] md:h-px md:w-full" />}
            <span aria-hidden="true" className={`play-turn absolute top-1 -left-2 size-4 rounded-full border-4 border-ground [--was-line:var(--ground)] [--was:var(--edge)] md:-top-2 md:left-0 ${i === 2 ? 'bg-brand' : 'bg-ink'}`} />
            <span className={label}>{when}</span>{what}
          </li>
        ))}
      </ol>
    </InView>
    <p className="max-w-none text-sm text-quiet">One case, not a statistic. Most hacks here come from the public list of Revoke.cash, which did not have this one a day later. <a className={link} href="/hacks/velo-farm-bridge">See the Velo hack</a></p>
  </Part>
)

// A line between two parts of a picture: down on phones, across on wide screens. The dot runs the way the arrow points.
const Wire = ({ wait }: { wait: number }) => (
  <div aria-hidden="true" className="relative mx-auto h-8 w-px lg:mx-0 lg:h-px lg:w-full" style={at(wait)}>
    <span className="play-draw absolute inset-0 origin-top-left bg-edge max-lg:[--from:1_0]" />
    <span className="play-flow absolute size-2 rounded-full bg-brand opacity-0 max-lg:-left-1 max-lg:[--flow:flow-down] lg:-top-1" />
    <span className="absolute size-2 border-t border-r border-edge max-lg:bottom-0 max-lg:-left-1 max-lg:rotate-135 lg:-top-1 lg:right-0 lg:rotate-45" />
  </div>
)

const subnet = (n: number) => SERVICES.find(s => s.subnet === n)!.name
const Step = ({ by, wait, children }: { by?: number; wait: number; children: ReactNode }) => (
  <li className="group/step relative flex items-baseline justify-between gap-3 pb-4 pl-5 last:pb-0" style={at(wait)}>
    <span aria-hidden="true" className="play-draw absolute top-3 left-0 h-full w-px origin-top bg-edge [--from:1_0] group-last/step:hidden" />
    <span aria-hidden="true" className={`play-turn absolute top-2 -left-1 size-2 rounded-full [--was:var(--edge)] ${by ? 'bg-brand' : 'bg-ink'}`} />
    <span>{by && <><span className="text-brand">{subnet(by)}</span>{' '}</>}{children}</span>
    {by && <span className={`${label} whitespace-nowrap`}>Subnet {by}</span>}
  </li>
)

// It plays in the order of the work: the subnets one after the other, the list, its locked copy, and the wallet.
export const HowItWorks = ({ hacks, contracts, bot }: { hacks: number; contracts: number; bot: boolean }) => (
  <Part id="how" title="How Ajar works" text="Four Bittensor subnets search, prove and read. A person approves what they find.">
    <InView className="grid lg:grid-cols-[minmax(0,5fr)_1fr_minmax(0,3fr)_1fr_minmax(0,5fr)] lg:items-center">
      <div className="flex flex-col gap-4">
        <Panel className="flex flex-col gap-4">
          <h3 className="text-amount">New hacks</h3>
          <ol><Step by={22} wait={0}>finds the report</Step><Step by={67} wait={150}>names the contract</Step><Step by={19} wait={300}>looks for proof</Step><Step wait={450}>A person approves</Step></ol>
        </Panel>
        <Panel><h3 className="text-amount">Known hacks</h3><p className="text-soft">The public list of Revoke.cash</p></Panel>
      </div>
      <Wire wait={500} />
      <div className="relative flex flex-col items-center" style={at(750)}>
        <Panel tone="ours" className="play-turn flex w-full flex-col items-center gap-2 text-center [--was-line:var(--edge)] [--was:var(--surface)]">
          <p className="text-wordmark">Ajar</p>
          <p><span className="block text-heading">{hacks} hacks</span>{contracts} contracts</p>
        </Panel>
        {/* Below the block and out of the row, so the lines meet the middle of the block. */}
        <p className="flex flex-col items-center text-center text-sm text-soft lg:absolute lg:top-full"><span aria-hidden="true" className="play-draw h-6 w-px origin-top bg-edge [--from:1_0]" /><span><span className="text-brand">{subnet(75)}</span> keeps a locked copy of what we proved</span><span className="text-quiet">Subnet 75</span></p>
      </div>
      <Wire wait={900} />
      <div className="flex flex-col gap-4">
        <Panel className="flex flex-col gap-4">
          <h3 className="text-amount">Your wallet, on six chains</h3>
          <div className="flex flex-wrap gap-3">{CHAIN_IDS.map((id, i) => <span key={id} className="play-come" style={at(1050 + i * 50)}><ChainLogo id={id} size={32} named /></span>)}</div>
          <p className="flex flex-wrap items-baseline justify-between gap-x-3"><span><span className="text-brand">{subnet(19)}</span> reads your approvals</span><span className={label}>Subnet 19</span></p>
        </Panel>
        {bot && <Panel><h3 className="text-amount">Your Telegram</h3><p className="text-soft">We look again every hour</p></Panel>}
      </div>
    </InView>
    <a href="/status" className={`${linkAlone} self-start`}>See if they are working right now<Arrow /></a>
  </Part>
)

// Read on https://revoke.cash and https://revoke.cash/premium on 31 December 2026. Look again before you change the date.
const ROWS = [
  ['Past hacks, on several chains', ['Free', 'on six chains'], ['$99', 'a year']],
  ['Watching a wallet', ['Free', 'by message'], ['$199', 'a year, and it revokes for you']],
  ['Hacks not on the public list yet', ['Yes', 'after a proof and a review'], ['No', '']],
  ['All approvals, on 70+ networks', ['No', ''], ['Yes', '']],
  ['Revoking', ['No', 'we open Revoke.cash'], ['Yes', '']],
] as const

const Cell = ({ value: [big, small] }: { value: readonly [string, string] }) => (
  <td className="px-2 py-4 sm:px-3"><span className={`text-amount ${big === 'No' ? 'text-quiet' : ''}`}>{big}</span> <span className="text-sm text-quiet max-sm:block">{small}</span></td>
)

export const Compared = () => (
  <Part title="Ajar and Revoke.cash" text="Use Revoke.cash to clean up a wallet, and Ajar to hear about the next hack.">
    <table className="w-full border-b border-line text-left">
      <thead>
        <tr>{['', 'Ajar', 'Revoke.cash'].map(h => <th key={h} scope="col" className={`w-1/3 px-2 py-2 font-normal max-sm:text-sm sm:px-3 ${h === 'Ajar' ? 'text-brand' : ''}`}>{h || <span className="sr-only">What</span>}</th>)}</tr>
      </thead>
      <tbody>
        {ROWS.map(([what, ajar, revoke]) => (
          <tr key={what} className="border-t border-line align-baseline"><th scope="row" className="py-4 pr-3 font-normal text-soft">{what}</th><Cell value={ajar} /><Cell value={revoke} /></tr>
        ))}
      </tbody>
    </table>
    <p className="text-sm text-quiet">Prices on 31 Dec 2026. On Revoke.cash, one chain at a time is free.</p>
  </Part>
)

export const Questions = ({ covers }: { covers: string }) => (
  <section id="questions" className="grid gap-x-12 gap-y-6 lg:grid-cols-[1fr_2fr]">
    <div className="flex flex-col gap-2">
      <h2 className="text-title">Questions</h2>
      <p className="text-soft">Something else? Ask us on <a className={link} href="https://github.com/hms1499/ajar/issues" target="_blank" rel="noopener noreferrer">GitHub</a>.</p>
    </div>
    <div className="border-t border-line">
      {[
        ['Is it safe to paste my address?', 'An address is public, and nobody can move tokens with it. We never ask you to connect, to sign, or for a seed phrase. To read your approvals we send the address to Bittensor Subnet 19, or to PublicNode if that does not answer. The page stores no wallet. The Telegram bot does, until you send /delete.'],
        ['Nothing was found. Is my wallet safe?', `Nobody can promise that. It means that no hacked contract we know about can take the tokens we checked. ${covers} An approval does not expire, so the next hack can still concern you.`],
        ['I hold none of that token now. Should I still revoke?', 'Yes. The approval stays open, so whatever you receive later can be taken.'],
        ['Is it enough to disconnect my wallet from the site?', 'No. Then the site no longer sees your address, but its contract can still move your tokens. Only a revoke ends that.'],
        ['How do I know that the page to revoke is real?', REVOKE_NOTE],
        ['Can Ajar get stolen tokens back?', 'No. A message can also come too late for the first theft. It helps against the next one, and protects what you receive later.'],
      ].map(([question, answer]) => (
        <details key={question} className="group/more border-b border-line">
          <summary className="flex cursor-pointer items-center justify-between gap-4 py-3 transition-colors duration-instant ease-hover hover:text-brand">{question}<Down /></summary>
          <p className="pb-4 text-soft">{answer}</p>
        </details>
      ))}
    </div>
  </section>
)

// The last scene is set like the first words behind the door, and its button leads back out through it.
export const Ending = () => (
  <section className="flex min-h-[70lvh] flex-col items-center justify-center gap-6 text-center">
    <h2 className="text-display">Is one of your doors still open?</h2>
    <p className="text-soft">It takes a few seconds. There is nothing to connect, and nothing to sign.</p>
    <a href="#check" className={button.primary}>Check a wallet</a>
  </section>
)
