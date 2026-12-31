// What the shelf behind the front door shows after a part of the story, and which sentence is there. Only numbers, so test/story.test.ts can check them.
import { part } from '../door/frame.ts'

export const COINS = 4 // and a phone on their left

// Scrolling, in heights of the window. 0 is when the first words inside are there. --story in story.css is LONG.
export const LEAVE = 1.8 // the way back out through the door
const INSIDE = 8
export const LONG = INSIDE + LEAVE
const PACE = 1.4
const OUT = INSIDE * PACE // 11.2, when the visitor turns to go
// The clock of the story, from the scroll. All times below are in it.
export const clock = (t: number) => (t < INSIDE ? t * PACE : OUT + (t - INSIDE))

export const HACKS = [0, 1, 2, 3].map(i => 5.85 + i * 0.3) // when each of the latest hacks takes a coin

export type Shelf = {
  open: number // how far the door behind the visitor is open: 0 to 1
  red: number // 1 while somebody takes something
  gone: number[] // of each coin, from the left: 0 on the shelf, 1 out of the door
  fresh: number[] // of each coin: 1 not here yet, 0 landed. New coins come from the side, the old ones left through the door
  phone: number // its screen
  buzz: number
  near: number // how close the visitor looks at the phone
  pressed: boolean
}

export function shelf(t: number): Shelf {
  const back = part(t, 0.55, 1.35) // back to the start: the door is ajar
  const again = part(t, 2.45, 3.05) // the hack: the same door opens wide
  const shut = part(t, 9.5, 10) // the revoke
  const first = t < 4.6, second = t < 8.5
  return {
    open: (1 - 0.8 * back + 0.8 * again) * (1 - shut) + part(t, OUT, OUT + 0.35),
    red: part(t, 2.4, 2.8) * (1 - part(t, 4.35, 4.75)) + part(t, 5.55, 5.85) * (1 - part(t, 9.85, 10)),
    // The light comes from the right, so the coin on the right goes first and comes back last.
    gone: Array.from({ length: COINS }, (_, i) => {
      const turn = COINS - 1 - i
      if (first) return t < 2 ? 1 - part(t, 0.7 + i * 0.1, 1.15 + i * 0.1) : part(t, 2.85 + turn * 0.2, 3.4 + turn * 0.2)
      return second ? part(t, HACKS[0] + turn * 0.3, HACKS[0] + turn * 0.3 + 0.5) : 0
    }),
    fresh: Array.from({ length: COINS }, (_, i) => (first ? 0 : 1 - part(t, (second ? 4.8 : 10.2) + i * 0.1, (second ? 5.2 : 10.6) + i * 0.1))),
    phone: part(t, 7.3, 7.42),
    buzz: part(t, 7.3, 7.34) * (1 - part(t, 7.6, 7.75)),
    near: part(t, 7.35, 8.1) * (1 - part(t, 9.1, 9.8)),
    pressed: t > 8.85,
  }
}

// When the words of each part come and go: come from, to, leave from, to.
export const SAID = [
  [-1, -0.9, 0.5, 0.75], // 55 wallets
  [0.8, 1.1, 2.1, 2.35], // you approve
  [2.6, 2.9, 4.2, 4.45], // the hack
  [4.65, 4.95, 7.1, 7.35], // it keeps happening
  [7.7, 8, 9, 9.25], // the phone
  [9.75, 10.05, OUT - 0.2, OUT], // you revoke
] as const
export const said = (t: number, [a, b, c, d]: readonly [number, number, number, number]) => ({ come: part(t, a, b), leave: part(t, c, d) })
// The same for the Velo case, which has no clock of its own. here: 0 when it is the turn of this sentence, 1 when it is the next one's.
export const turn = (here: number, first: boolean, last: boolean) => ({ come: first ? 1 : part(here, 0, 0.22), leave: last ? 0 : part(here, 0.82, 1) })
