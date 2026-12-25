import { CHAIN_IDS, type ChainId } from '../chains.ts'
import type { Hack } from '../hacks.ts'
import { ChainLogo } from './logos.tsx'

export type HackMark = Pick<Hack, 'slug' | 'name' | 'chains'>
type Row = { state: 'loading' | 'done' | 'unknown'; open: string[] }

// One column per hack, oldest on the left, and one row per chain. With `rows`, each row shows the live state of its chain.
export function Matrix({ hacks, rows, label }: { hacks: HackMark[]; rows?: Record<ChainId, Row>; label: string }) {
  const cell = (hack: HackMark, id: ChainId) => {
    if (!hack.chains.includes(id)) return 'fill-cell-off'
    const row = rows?.[id]
    if (!row) return 'fill-cell-on'
    if (row.open.includes(hack.slug)) return 'fill-hot'
    return row.state === 'done' ? 'fill-cell-done' : row.state === 'loading' ? 'animate-scan fill-cell-done' : 'fill-cell-off stroke-edge'
  }
  return (
    <div className="flex h-23 gap-3">
      <div className="grid grid-rows-4 items-center">{CHAIN_IDS.map(id => <ChainLogo key={id} id={id} size={16} />)}</div>
      <svg role="img" aria-label={label} viewBox={`0 0 ${hacks.length * 8 - 2} 92`} preserveAspectRatio="none" className="h-full min-w-0 flex-1">
        {hacks.toReversed().map((hack, x) => (
          <g key={hack.slug}>
            <title>{hack.name}</title>
            {CHAIN_IDS.map((id, y) => (
              <rect
                key={id}
                x={x * 8}
                y={y * 23 + 3}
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
