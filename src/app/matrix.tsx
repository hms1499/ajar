import { CHAIN_IDS, type ChainId } from '../chains.ts'
import type { Hack } from '../hacks.ts'
import { ChainLogo } from './logos.tsx'

export type HackMark = Pick<Hack, 'slug' | 'name' | 'chains'>
// open: approvals that are still there. now: those of them that can take something today.
type Row = { state: 'loading' | 'done' | 'unknown'; open: string[]; now: string[] }

const ROW = 23 // pixels
const HEIGHT = CHAIN_IDS.length * ROW

// One column per hack, oldest on the left, and one row per chain. With `rows`, each row shows the live state of its chain.
export function Matrix({ hacks, rows, label }: { hacks: HackMark[]; rows?: Record<ChainId, Row>; label: string }) {
  const cell = (hack: HackMark, id: ChainId) => {
    if (!hack.chains.includes(id)) return 'fill-cell-off'
    const row = rows?.[id]
    if (!row) return 'fill-cell-on'
    if (row.now.includes(hack.slug)) return 'fill-hot'
    if (row.open.includes(hack.slug)) return 'fill-cell-on'
    return row.state === 'done' ? 'fill-cell-done' : row.state === 'loading' ? 'animate-scan fill-cell-done' : 'fill-cell-off stroke-edge'
  }
  return (
    <div className="flex gap-3" style={{ height: HEIGHT }}>
      <div className="grid auto-rows-fr items-center">{CHAIN_IDS.map(id => <ChainLogo key={id} id={id} size={16} />)}</div>
      <svg role="img" aria-label={label} viewBox={`0 0 ${hacks.length * 8 - 2} ${HEIGHT}`} preserveAspectRatio="none" className="h-full min-w-0 flex-1">
        {hacks.toReversed().map((hack, x) => (
          <g key={hack.slug}>
            <title>{hack.name}</title>
            {CHAIN_IDS.map((id, y) => (
              <rect
                key={id}
                x={x * 8}
                y={y * ROW + 3}
                width="6"
                height="17"
                rx="1"
                vectorEffect="non-scaling-stroke"
                className={`transition-[fill] duration-300 ${cell(hack, id)}`}
                style={rows && { transitionDelay: `${x * 8}ms`, animationDelay: `${x * 22}ms` }}
              />
            ))}
          </g>
        ))}
      </svg>
    </div>
  )
}
