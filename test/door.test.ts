import { readFileSync } from 'node:fs'
import { expect, test, vi } from 'vitest'
import { closingHeight, framing, H, look, type Place, play, still, stillScript, W, WALK, walks } from '../src/app/door/frame.ts'
import { createMotion, REST } from '../src/app/door/motion.ts'
import type { ChainId } from '../src/chains.ts'
import { type ChainView, closedHacks, type ExposureView, goneSince } from '../src/view.ts'

const exposure = (slug: string, o: Partial<ExposureView> = {}) => ({ slug, name: slug, symbol: 'USDC', contract: '0x1', asset: '0xa', empty: false, ...o }) as ExposureView
const view = (chainId: ChainId, exposures: ExposureView[] = [], o: Partial<ChainView> = {}): ChainView =>
  ({ chainId, state: exposures.length ? 'exposed' : 'clear', incomplete: false, reads: 1, backup: 0, exposures, ...o })
const unknown = (chainId: ChainId) => view(chainId, [], { state: 'unknown', incomplete: true })

test('an approval is gone only when a complete answer says so', () => {
  const [usdc, dai] = [exposure('pooltogether'), exposure('pooltogether', { asset: '0xb' })]
  const before = view(1, [usdc, dai])
  expect(goneSince(before, view(1, [dai]))).toEqual([usdc])
  expect(goneSince(before, view(1))).toEqual([usdc, dai])
  expect(goneSince(before, view(1, [usdc, dai]))).toEqual([])
  expect(goneSince(before, unknown(1))).toEqual([])
  expect(goneSince(before, view(1, [dai], { incomplete: true }))).toEqual([]) // USDC may be among the failed reads
})

test('a door shuts only for a hack that can take nothing any more', () => {
  const [usdc, dai, other] = [exposure('pooltogether'), exposure('pooltogether', { asset: '0xb' }), exposure('butter-network')]
  expect(closedHacks([usdc, dai], [other], true)).toEqual(['pooltogether'])
  expect(closedHacks([usdc], [dai], true)).toEqual([]) // one of two approvals is still open
  expect(closedHacks([usdc, other], [], true)).toEqual(['pooltogether', 'butter-network'])
  expect(closedHacks([usdc, other], [dai], true)).toEqual(['butter-network'])
  expect(closedHacks([usdc], [], false)).toEqual([]) // a chain did not answer, and the hack may be open there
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
  motion.to('light', 1, 1200)
  motion.tick(1 / 60, 1)
  expect(motion.s).toMatchObject({ angle: 0, light: 1 })
  expect(motion.moving()).toBe(false)
})

const inside = (place: Place, w: number, h: number) => {
  const { x, y, scale, left } = framing(w, h, place)
  const half = (W / 2 + 0.11) * scale // with its casing
  expect(x - half, `${place} ${w}`).toBeGreaterThan(0)
  expect(x + half, `${place} ${w}`).toBeLessThan(w)
  expect(y - (H + 0.11) * scale, `${place} ${w}`).toBeGreaterThan(0)
  if (w >= 1024) expect(x - half, `${place} ${w}`).toBeGreaterThan(left + Math.min(620, w * 0.52) + 16)
}

test('the door is in the picture on every screen, and beside the text on wide ones', () => {
  for (const [w, h] of [[320, 768], [390, 844], [768, 1024], [1024, 680], [1280, 720], [1440, 900], [2560, 1440]]) inside('home', w, h)
})

test('the wall is high enough for the text that stands on it', () => {
  for (const text of [200, 349, 520]) {
    const h = closingHeight(text)
    const { y, scale } = framing(1440, h, 'closing')
    expect(y - 0.115 * scale, `${text}`).toBeGreaterThan(text + 8) // the board along the foot of the wall
  }
  expect(closingHeight(200)).toBe(460)
})

test('so is the door that shuts after a revoke', () => {
  for (const [w, h] of [[320, 320], [390, 320], [768, 320], [1024, 460], [1440, 460], [2560, 460]]) inside('closing', w, h)
})

test('the way through the door starts at the first screen and ends with the first words in their real size', () => {
  for (const [w, h, seen] of [[390, 768, 629], [390, 844, 844], [768, 1024, 1024], [1280, 720, 720], [1440, 900, 900], [3440, 1440, 1440]]) {
    const frame = framing(w, h, 'home', w >= 1024, seen)
    const start = look(0, frame, w, h)
    expect([start.x, start.y, start.scale].map(Math.round)).toEqual([frame.x, frame.y, frame.scale].map(Math.round))
    const end = look(1, frame, w, h, { x: 1, y: -1 }) // wherever the pointer is
    expect(end.room.x).toBeCloseTo(w / 2)
    expect(end.room.y).toBeCloseTo(h - seen / 2)
    expect(end.room.scale).toBeCloseTo(1)
    expect(end.x - (W / 2) * end.scale, `${w}`).toBeLessThan(0) // the frame of the door is out of the window
    expect(end.x + (W / 2) * end.scale, `${w}`).toBeGreaterThan(w)
    let before = start.scale
    for (let walk = 0; walk <= 1; walk += 0.02) {
      const { scale, room } = look(walk, frame, w, h)
      expect(scale).toBeGreaterThanOrEqual(before)
      expect(room.scale).toBeLessThanOrEqual(1)
      before = scale
    }
  }
})

test('the style sheets and the door ask the same question before a visitor walks', () => {
  const [globals, story] = ['src/app/globals.css', 'src/app/story/story.css'].map(file => readFileSync(file, 'utf8'))
  for (const css of [globals, story]) {
    expect(css).toContain(`@media screen and ${WALK} and (scripting: enabled) {\n  :where(:root:not([data-still])) {`)
    expect(css).not.toContain('prefers-reduced-motion: no-preference') // "Play the story" could not take it back
  }
  expect(globals).toContain('--way: 200lvh;') // door.tsx counts with two windows
})

test('a visitor walks unless the system asks for less motion, until they press Play the story', () => {
  const html = { dataset: {} as Record<string, string>, toggleAttribute: (_: string, on: boolean) => void (on ? (html.dataset.still = '') : delete html.dataset.still) }
  const system = { matches: true, onchange: () => {} }
  vi.stubGlobal('document', { documentElement: html })
  vi.stubGlobal('localStorage', {})
  vi.stubGlobal('matchMedia', (query: string) => (query.includes('reduced-motion') ? system : { matches: true }))
  new Function(stillScript)()
  expect([still(), walks()]).toEqual([true, false])
  play()
  expect([still(), walks()]).toEqual([false, true])
  system.onchange()
  expect(walks()).toBe(false)
  system.matches = false
  system.onchange()
  expect(walks()).toBe(true)
  vi.unstubAllGlobals()
})
