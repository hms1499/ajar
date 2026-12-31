// What the shelf behind the front door shows after a part of the story, and which sentence is there. Only numbers, so test/story.test.ts can check them.
import { part } from '../door/frame.ts'

export const COINS = 4 // and a phone on their left

// Scrolling, in heights of the window. 0 is when the first words inside are there. --story in story.css is LONG.
export const LEAVE = 1.8 // the way back out through the door
const INSIDE = 4.6
export const LONG = INSIDE + LEAVE
const PACE = 1.4
const OUT = INSIDE * PACE // 6.44, when the visitor turns to go
// The clock of the story, from the scroll. All times below are in it.
export const clock = (t: number) => (t < INSIDE ? t * PACE : OUT + (t - INSIDE))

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
  const ajar = part(t, 0.05, 0.7) // back to the start: the door stands ajar
  const again = part(t, 0.95, 1.5) // the hack: the same door opens wide
  const shut = part(t, 4.75, 5.1) // the revoke
  const taken = t < 2.8 // after that the coins are new ones, which the phone warns about
  return {
    open: (1 - 0.8 * ajar + 0.8 * again) * (1 - shut) + part(t, OUT, OUT + 0.35),
    red: part(t, 0.95, 1.3) * (1 - part(t, 4.95, 5.1)),
    // The light comes from the right, so the coin on the right goes first.
    gone: Array.from({ length: COINS }, (_, i) => (taken ? part(t, 1.35 + (COINS - 1 - i) * 0.2, 1.9 + (COINS - 1 - i) * 0.2) : 0)),
    fresh: Array.from({ length: COINS }, (_, i) => (taken ? 0 : 1 - part(t, 3 + i * 0.1, 3.4 + i * 0.1))),
    phone: part(t, 3.15, 3.27),
    buzz: part(t, 3.15, 3.19) * (1 - part(t, 3.45, 3.6)),
    near: part(t, 3.2, 3.9) * (1 - part(t, 4.6, 5.15)),
    pressed: t > 4.45,
  }
}

// When the words of each part come and go: come from, to, leave from, to. One comes as soon as the one before it is gone.
export const SAID = [
  [-1, -0.9, 0.9, 1.1], // you approve
  [1.1, 1.35, 3, 3.2], // the hack
  [3.2, 3.45, 4.6, 4.8], // the phone
  [4.8, 5.1, OUT - 0.2, OUT], // you revoke
] as const
export const said = (t: number, [a, b, c, d]: readonly [number, number, number, number]) => ({ come: part(t, a, b), leave: part(t, c, d) })
