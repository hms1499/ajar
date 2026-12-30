// Sizes in metres, and where things stand on the screen. Without three.js, so the page can use it before the scene has loaded.
import { CHAIN_IDS } from '../../chains.ts'

export const W = 0.9 // a door
export const H = 2.1
export const DEPTH = 0.16 // the wall
export const PITCH = 1.5 // from one hack to the next
export const ROW = 2.9 // from one chain to the next
export const ROWS = CHAIN_IDS.length

export type Cell = { col: number; row: number }
export const at = ({ col, row }: Cell) => ({ x: col * PITCH, y: -row * ROW })

export const WIDE = 1024 // Tailwind's lg: from here on the scene is the backdrop, and the text stands on it
const GUTTER = 34 // for the chain logos

export type Frame = ReturnType<typeof framing>
// near: where the foot of the door stands, in pixels, and how many pixels a metre has. far: the same for the first door of the whole wall.
export function framing(w: number, h: number, hacks: number) {
  const wide = w >= WIDE
  const content = Math.min(1328, w) - (w >= 640 ? 48 : 40) // the column of `page` in styles.ts
  const left = (w - content) / 2
  const span = Math.max(hacks - 1, 0) * PITCH + W
  const scale = wide ? (content - GUTTER) / span : Math.max((content - GUTTER) / span, 8.4)
  const floor = wide ? Math.min(196, h * 0.215) : 64 // how much of it shows under the door
  return {
    left,
    right: w - left,
    floor,
    near: wide
      ? { x: left + content * 0.73, y: h - floor, scale: Math.min(h * 0.61, 560) / H }
      : { x: w * 0.7, y: h - floor, scale: Math.min(340, h * 0.7) / H },
    // On phones the wall is wider than the screen. start and end: where its first door is when the camera looks at the left and at the right end.
    far: { start: left + GUTTER, end: Math.min(left + GUTTER, left + content - span * scale), y: h * (wide ? 0.56 : 0.3) + H * scale, scale },
  }
}
