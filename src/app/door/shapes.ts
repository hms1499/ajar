import { BoxGeometry, ExtrudeGeometry, LatheGeometry, Path, PlaneGeometry, Shape, SphereGeometry, Vector2 } from 'three'
import { DEPTH, H, PITCH, ROW, ROWS, W } from './frame.ts'

export const THICK = 0.045 // of the door leaf
export const CASING = 0.091 // how far the casing reaches beside the opening
const PANELS: [number, number, number, number][] = [[0.118, 0.2, 0.782, 0.84], [0.118, 1, 0.782, 1.978]]

const draw = <P extends Path>(path: P, points: readonly (readonly [number, number])[]) => {
  path.setFromPoints(points.map(([x, y]) => new Vector2(x, y)))
  path.closePath()
  return path
}
const rect = <P extends Path>(path: P, x0: number, y0: number, x1: number, y1: number) => draw(path, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]])
const extrude = (shape: Shape, depth: number, bevel = 0) =>
  new ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 1 }).translate(0, 0, bevel)

function leaf() {
  const shape = rect(new Shape(), 0.003, 0.007, W - 0.004, H - 0.003)
  shape.holes.push(...PANELS.map(p => rect(new Path(), ...p)))
  return shape
}
// The frame around an opening, from `inner` to `outer` metres beside it.
const casing = (outer: number, inner = 0) =>
  draw(new Shape(), [[-outer, 0], [-outer, H + outer], [W + outer, H + outer], [W + outer, 0], [W + inner, 0], [W + inner, H + inner], [-inner, H + inner], [-inner, 0]])
const knob = [[0, 0], [0.027, 0], [0.027, 0.004], [0.024, 0.008], [0.011, 0.01], [0.0095, 0.03], [0.014, 0.036], [0.024, 0.043], [0.0275, 0.054], [0.025, 0.064], [0.016, 0.071], [0, 0.073]]

// The door in front of the camera.
export const big = () => ({
  painted: [
    extrude(leaf(), THICK, 0.004),
    ...PANELS.flatMap(([x0, y0, x1, y1]) => [
      new BoxGeometry(x1 - x0 + 0.02, y1 - y0 + 0.02, 0.012).translate((x0 + x1) / 2, (y0 + y1) / 2, 0.014),
      new ExtrudeGeometry(rect(new Shape(), x0 + 0.045, y0 + 0.045, x1 - 0.045, y1 - 0.045), { depth: 0.001, bevelThickness: 0.009, bevelSize: 0.03, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, 0.02),
    ]),
  ],
  knob: new LatheGeometry(knob.map(([r, y]) => new Vector2(r, y)), 40).rotateX(Math.PI / 2).translate(W - 0.062, 0.95, THICK),
  // Casing, its raised outer band, the strips the door shuts against, and the skirting boards.
  trim: [
    extrude(casing(CASING - 0.006), 0.018, 0.005),
    extrude(casing(CASING, 0.065), 0.032, 0.005),
    ...[[0.006, H / 2, 0.012, H], [W - 0.006, H / 2, 0.012, H], [W / 2, H - 0.006, W, 0.012]].map(([x, y, w, h]) => new BoxGeometry(w, h, 0.03).translate(x, y, THICK + 0.018 - DEPTH)),
    ...[-30 - CASING, W + CASING].map(x => extrude(rect(new Shape(), 0, 0, 30, 0.115), 0.017, 0.005).translate(x, 0, 0)),
  ],
  beyond: new BoxGeometry(4.4, 2.62, 3.2).translate(0.8, 1.3, -DEPTH - 1.6),
  haze: new BoxGeometry(13, 8, 2.6).translate(W / 2, 1.1, 1.3),
})

// All the others. They are seen from far away, so they are simple.
export const small = () => ({
  leaf: extrude(leaf(), 0.03),
  panel: new BoxGeometry(W - 0.1, H - 0.1, 0.01).translate(W / 2, H / 2, 0.006),
  knob: new SphereGeometry(0.036, 8, 6).translate(W - 0.07, 0.95, 0.06),
  casing: extrude(casing(CASING - 0.006), 0.05),
  opening: new PlaneGeometry(W, H).translate(W / 2, H / 2, 0.004),
  glow: new PlaneGeometry(12, 12).translate(W / 2, H / 2, 0.3),
})

// The wall for so many hacks, with one real opening whose corner is at x, y.
export function wall(hacks: number, x: number, y: number) {
  const shape = rect(new Shape(), -40, -(ROWS - 1) * ROW - 1.4, hacks * PITCH + 40, H + 1.5)
  shape.holes.push(rect(new Path(), x, y, x + W, y + H))
  return extrude(shape, DEPTH).translate(0, 0, -DEPTH)
}
export const slab = (hacks: number) => new BoxGeometry(hacks * PITCH + 80, 0.18, 4.12).translate((hacks * PITCH) / 2, -0.09, 1.9)

// A window in a side wall, out of the picture. Only its light shows, as a slanted patch on the wall and the floor.
export function sideWindow() {
  const [z0, y0, w, h, bar] = [5.75, 3.2, 1.175, 0.967, 0.035]
  const shape = rect(new Shape(), -30, -20, 30, 30)
  for (let i = 0; i < 6; i++) {
    const [z, y] = [z0 + (i % 2) * w, y0 + Math.floor(i / 2) * h]
    shape.holes.push(rect(new Path(), -z - w + bar, y + bar, -z - bar, y + h - bar))
  }
  return extrude(shape, 0.04).rotateY(Math.PI / 2).translate(-7, 0, 0)
}
