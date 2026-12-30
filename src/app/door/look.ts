// From the answers of the chains to what the scene shows. Only this file decides which doors stand open.
import { CHAIN_IDS, type ChainId } from '../../chains.ts'
import type { Hack } from '../../hacks.ts'
import type { ChainView, ExposureView } from '../../view.ts'
import type { Cell } from './frame.ts'

export type Look = {
  act: 'home' | 'checking' | 'wall' | 'door'
  focus: Cell // the door in front of the camera
  open: (Cell & { now: boolean })[] // now: something can be taken through it today
  dark: number[] // rows of chains that could not be read
}
type Mark = Pick<Hack, 'slug' | 'chains'>

// hacks are newest first. On the wall the oldest is on the left.
export const wallOf = (hacks: Mark[]) => hacks.toReversed().map(hack => CHAIN_IDS.map(id => hack.chains.includes(id)))

export function cellOf(hacks: Mark[], slug: string, chainId: ChainId): Cell | null {
  const i = hacks.findIndex(h => h.slug === slug)
  return hacks[i]?.chains.includes(chainId) ? { col: hacks.length - 1 - i, row: CHAIN_IDS.indexOf(chainId) } : null
}

export const homeCell = (hacks: Mark[]) => cellOf(hacks, 'pooltogether', 1) ?? (hacks[0] ? cellOf(hacks, hacks[0].slug, hacks[0].chains[0]) : null)

const same = (a: Cell, b: Cell) => a.col === b.col && a.row === b.row

export function lookOf(hacks: Mark[], views: Partial<Record<ChainId, ChainView>>): Look {
  const open: Look['open'] = []
  for (const id of CHAIN_IDS) {
    for (const { slug, empty } of views[id]?.exposures ?? []) {
      const cell = cellOf(hacks, slug, id)
      const known = cell && open.find(o => same(o, cell))
      if (known) known.now ||= !empty
      else if (cell) open.push({ ...cell, now: !empty })
    }
  }
  const first = open.find(o => o.now) ?? open[0]
  return {
    act: CHAIN_IDS.some(id => !views[id]) ? 'checking' : first ? 'door' : 'wall',
    focus: first ? { col: first.col, row: first.row } : (homeCell(hacks) ?? { col: 0, row: 0 }),
    open,
    dark: CHAIN_IDS.flatMap((id, row) => (views[id]?.state === 'unknown' ? [row] : [])),
  }
}

// Approvals that are not there any more. A failed or partial answer proves nothing, so then none of them is.
export const goneSince = (before: ChainView, after: ChainView): ExposureView[] =>
  after.state === 'unknown' || after.incomplete
    ? []
    : before.exposures.filter(b => !after.exposures.some(a => a.contract === b.contract && a.asset === b.asset))
