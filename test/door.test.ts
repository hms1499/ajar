import { expect, test } from 'vitest'
import { framing, H, W } from '../src/app/door/frame.ts'
import { cellOf, goneSince, homeCell, lookOf, wallOf } from '../src/app/door/look.ts'
import { createMotion, REST } from '../src/app/door/motion.ts'
import { CHAIN_IDS, type ChainId } from '../src/chains.ts'
import type { ChainView, ExposureView } from '../src/view.ts'

// Newest first, as the site has them.
const hacks = [
  { slug: 'butter-network', name: 'Butter Network Hack', chains: [...CHAIN_IDS] },
  { slug: 'pooltogether', name: 'PoolTogether Pod Hack', chains: [1 as const] },
  { slug: 'old', name: 'Old Hack', chains: [56 as const] },
]
const exposure = (slug: string, o: Partial<ExposureView> = {}) => ({ slug, contract: '0x1', asset: '0xa', empty: false, ...o }) as ExposureView
const view = (chainId: ChainId, exposures: ExposureView[] = [], o: Partial<ChainView> = {}): ChainView =>
  ({ chainId, state: exposures.length ? 'exposed' : 'clear', incomplete: false, reads: 1, backup: 0, exposures, ...o })
const answers = (...views: ChainView[]) => Object.fromEntries([...CHAIN_IDS.map(id => view(id)), ...views].map(v => [v.chainId, v]))
const unknown = (chainId: ChainId) => view(chainId, [], { state: 'unknown', incomplete: true })

test('the wall has one column for each hack, oldest on the left, and one row for each chain', () => {
  expect(wallOf(hacks).map(column => column.map(Number).join(''))).toEqual(['001000', '100000', '111111'])
  expect(cellOf(hacks, 'pooltogether', 1)).toEqual({ col: 1, row: 0 })
  expect(cellOf(hacks, 'pooltogether', 56)).toBeNull() // no door there
  expect(cellOf(hacks, 'added-a-minute-ago', 1)).toBeNull()
})

test('the door of the home page is PoolTogether, or the newest hack if that is not on the list', () => {
  expect(homeCell(hacks)).toEqual({ col: 1, row: 0 })
  expect(homeCell([hacks[2]])).toEqual({ col: 0, row: 2 })
  expect(homeCell([])).toBeNull()
})

test('while a chain has not answered, the torch goes on, and doors that were found already stand open', () => {
  const look = lookOf(hacks, { 1: view(1, [exposure('pooltogether')]) })
  expect(look.act).toBe('checking')
  expect(look.open).toEqual([{ col: 1, row: 0, now: true }])
})

test('the camera goes to a door that something can be taken through now, before one that is only open', () => {
  const look = lookOf(hacks, answers(view(1, [exposure('butter-network', { empty: true }), exposure('pooltogether')])))
  expect(look.act).toBe('door')
  expect(look.focus).toEqual({ col: 1, row: 0 })
  expect(look.open).toEqual([{ col: 2, row: 0, now: false }, { col: 1, row: 0, now: true }])
})

test('two tokens behind one door make one door, and it is red when one of them can be taken', () => {
  const look = lookOf(hacks, answers(view(1, [exposure('pooltogether', { empty: true }), exposure('pooltogether', { asset: '0xb' })])))
  expect(look.open).toEqual([{ col: 1, row: 0, now: true }])
})

test('a chain that could not be read is dark, so it never looks like shut doors', () => {
  const look = lookOf(hacks, answers(unknown(8453)))
  expect(look).toMatchObject({ act: 'wall', open: [], dark: [CHAIN_IDS.indexOf(8453)] })
})

test('nothing found shows the whole wall', () => {
  expect(lookOf(hacks, answers())).toMatchObject({ act: 'wall', open: [], dark: [] })
})

test('a hack that is newer than the page has no door, but the check still ends', () => {
  expect(lookOf(hacks, answers(view(1, [exposure('added-a-minute-ago')])))).toMatchObject({ act: 'wall', open: [] })
})

test('an approval is gone only when a complete answer says so', () => {
  const [usdc, dai] = [exposure('pooltogether'), exposure('pooltogether', { asset: '0xb' })]
  const before = view(1, [usdc, dai])
  expect(goneSince(before, view(1, [dai]))).toEqual([usdc])
  expect(goneSince(before, view(1))).toEqual([usdc, dai])
  expect(goneSince(before, view(1, [usdc, dai]))).toEqual([])
  expect(goneSince(before, unknown(1))).toEqual([])
  expect(goneSince(before, view(1, [dai], { incomplete: true }))).toEqual([]) // USDC may be among the failed reads
})

const run = (motion: ReturnType<typeof createMotion>, seconds: number, each = () => {}) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    motion.tick(1 / 60, 0)
    each()
  }
}

test('a door that is thrown shut stops at its frame', () => {
  const motion = createMotion(() => false)
  let least = 1
  motion.swing(0, 60, 7)
  run(motion, 3, () => (least = Math.min(least, motion.s.angle)))
  expect(least).toBe(0)
  expect(motion.s.angle).toBeCloseTo(0, 3)
  expect(motion.moving()).toBe(false)
})

test('a door that is let go swings back to where it stood', () => {
  const motion = createMotion(() => false)
  motion.hold(0)
  run(motion, 1)
  expect(motion.s.angle).toBeLessThan(0.02)
  motion.swing(REST)
  run(motion, 6)
  expect(motion.s.angle).toBeCloseTo(REST, 2)
  expect(motion.moving()).toBe(false)
})

test('with less motion everything is in its place at once', () => {
  const motion = createMotion(() => true)
  motion.swing(0)
  motion.to('far', 1, 1200)
  motion.tick(1 / 60, 1)
  expect(motion.s).toMatchObject({ angle: 0, far: 1 })
  expect(motion.moving()).toBe(false)
})

test('the door is in the picture on every screen, and beside the text on wide ones', () => {
  for (const [w, h] of [[320, 460], [390, 460], [768, 460], [1024, 680], [1280, 720], [1440, 900], [2560, 940]]) {
    const { near, left } = framing(w, h, 69)
    const half = (W / 2 + 0.11) * near.scale // with its casing
    expect(near.x - half, `${w}`).toBeGreaterThan(0)
    expect(near.x + half, `${w}`).toBeLessThan(w)
    expect(near.y - H * near.scale, `${w}`).toBeGreaterThan(0)
    if (w >= 1024) expect(near.x - half, `${w}`).toBeGreaterThan(left + Math.min(620, w * 0.52) + 16)
  }
})
