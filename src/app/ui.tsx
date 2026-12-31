import type { ReactNode } from 'react'
import { CHAINS, type ChainId } from '../chains.ts'
import { ChainLogo } from './logos.tsx'
import { inset } from './styles.ts'

// now: a hacked contract can take something today. open: it still has an approval, but there is nothing to take.
// ours: Ajar itself, and the alerts that only Ajar sends. It has the colour of the door.
export type Tone = 'plain' | 'open' | 'now' | 'unknown' | 'ours'
const TONES: Record<Tone, { frame: string; tint: string }> = {
  plain: { frame: 'border-line', tint: 'bg-surface' },
  open: { frame: 'border-edge', tint: 'bg-surface' },
  now: { frame: 'border-hot', tint: 'bg-hot-tint' },
  unknown: { frame: 'border-dashed border-ink', tint: 'bg-warn-tint' },
  ours: { frame: 'border-ours', tint: 'bg-ours text-on-ours' },
}

// enter: the panel comes in, after this many others.
type PanelProps = { tone?: Tone; head?: ReactNode; enter?: number; className?: string; children: ReactNode }

// Each part comes 45 ms after the one before it, at most 8 of them.
export const after = (enter?: number) => (enter ? { animationDelay: `${Math.min(enter, 8) * 45}ms` } : undefined)

// Without a head the whole panel has the tint and the space inside. With one, only the head has them, and what follows reaches the border.
export function Panel({ tone = 'plain', head, enter, className = '', children }: PanelProps) {
  const { frame, tint } = TONES[tone]
  const box = `rounded-xl border ${frame} ${enter === undefined ? '' : 'animate-enter'} ${className}`
  const style = after(enter)
  if (!head) return <section style={style} className={`p-5 sm:p-6 ${tint} ${box}`}>{children}</section>
  return (
    <section style={style} className={`overflow-hidden ${box}`}>
      <div className={`${inset} py-4 ${tint}`}>{head}</div>
      {children}
    </section>
  )
}

// One thing in a list, with a border of its own. className sets its columns.
export const Row = ({ tone, className, children }: { tone: Tone; className: string; children: ReactNode }) => <li className={`rounded-xl border bg-ground p-4 ${TONES[tone].frame} ${className}`}>{children}</li>

// A panel that says one thing and has one button for it.
export function Notice({ tone, title, action, enter, children }: Omit<PanelProps, 'head' | 'className'> & { title: string; action: ReactNode }) {
  return (
    <Panel tone={tone} enter={enter} className="flex flex-wrap items-center justify-between gap-x-12 gap-y-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-heading">{title}</h2>
        <p className="text-soft">{children}</p>
      </div>
      {action}
    </Panel>
  )
}

// A part of a page. className is for its place on the page, never for the space inside.
export const Section = ({ id, title, className = '', children }: { id?: string; title: ReactNode; className?: string; children: ReactNode }) => (
  <section id={id} className={`flex min-w-0 flex-col gap-3 ${className}`}>
    <h2 className="text-heading">{title}</h2>
    {children}
  </section>
)

// One chain in a row of six. line: what we know about it, right under its name.
export const ChainPanel = ({ id, tone, line, children }: { id: ChainId; tone: Tone; line: ReactNode; children?: ReactNode }) => (
  <li className={`flex flex-col gap-3 rounded-xl border p-3 transition-colors duration-base ease-hover sm:p-4 ${TONES[tone].frame} ${tone === 'unknown' ? TONES.unknown.tint : 'bg-surface'}`}>
    <div className="flex flex-col gap-1">
      <span className="flex items-center gap-2"><ChainLogo id={id} />{CHAINS[id].name}</span>
      {line}
    </div>
    {children}
  </li>
)

// A part of a whole, with its words in it. What is gone stays as a broken line.
export const Bar = ({ share, children }: { share: number; children: ReactNode }) => (
  <div className="relative h-16">
    {share < 1 && <span aria-hidden="true" className="absolute inset-0 rounded-lg border border-dashed border-edge" />}
    <div className="relative flex h-full items-center justify-between gap-3 rounded-lg bg-ink px-5 text-ground" style={{ width: `${share * 100}%` }}>{children}</div>
  </div>
)

// Stands where something we are waiting for will be, with the same size. className says how large.
export const Skeleton = ({ className }: { className: string }) => <span aria-hidden="true" className={`block animate-wait rounded-sm bg-fill ${className}`} />

type Option = { value: string; name: string; mark?: ReactNode }

// One of a few. The options are equally wide, so the light one can slide to the next. Below 1024px an option with a mark shows only that.
export function Choice({ label, options, value, onChange }: { label: string; options: Option[]; value: string; onChange: (value: string) => void }) {
  const width = `calc((100% - 0.5rem) / ${options.length})`
  return (
    <fieldset className="relative flex max-w-full rounded-xl bg-fill px-1 max-sm:w-full">
      <legend className="sr-only">{label}</legend>
      <span aria-hidden="true" className="absolute inset-y-1 left-1 rounded-lg border border-line bg-ground transition-transform duration-fast ease-move" style={{ width, transform: `translateX(${options.findIndex(o => o.value === value) * 100}%)` }} />
      {options.map(o => (
        <label key={o.value} title={o.name} className="relative flex h-11 min-w-10 flex-1 basis-0 cursor-pointer items-center justify-center gap-2 rounded-lg px-1 text-sm whitespace-nowrap text-quiet outline-offset-2 outline-brand transition-colors duration-instant ease-hover hover:text-ink has-checked:text-ink has-focus-visible:outline-2 lg:min-w-31">
          <input type="radio" name={label} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} className="sr-only" />
          {o.mark}<span className={o.mark ? 'max-lg:sr-only' : ''}>{o.name}</span>
        </label>
      ))}
    </fieldset>
  )
}
