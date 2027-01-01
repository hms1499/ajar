// Sizes in metres, and where the door stands on the screen. Without three.js, so the page can use it before the scene has loaded.
export const W = 0.9 // a door
export const H = 2.1
export const DEPTH = 0.16 // the wall

// Tailwind's lg: from here on the scene is the backdrop, and the text stands on it. In rem, so it moves with the font size of the browser.
export const WIDE = '(width >= 64rem)'

// A visitor can go through the front door. In a lower window the words inside would not fit. globals.css and story.css ask the same.
// Beside the shelf they need less height. A laptop with Windows at 125% has a window of about 30rem.
export const WALK = '((height >= 34rem) or ((width >= 64rem) and (height >= 26rem)))'

// Many Windows machines ask for less motion, and their owners do not know it. So it is an attribute and not a media query: who presses "Play the story"
// takes it back, until the page is loaded again. The script runs before the first paint.
export const stillScript =
  "{const q=matchMedia('(prefers-reduced-motion:reduce)');(q.onchange=()=>document.documentElement.toggleAttribute('data-still',q.matches))()}"
export const still = () => 'still' in document.documentElement.dataset
export const play = () => document.documentElement.toggleAttribute('data-still', false)
export const walks = () => !still() && matchMedia(WALK).matches

// home: the front door. closing: the wall that comes in after a revoke.
export type Place = 'home' | 'closing'
export type Frame = ReturnType<typeof framing>

// x, y: where the foot of the door stands, in pixels. scale: how many pixels a metre has.
// middle: the middle of what is seen of the wall. The wall can be higher than the window (`seen`), and its foot is what stays in view.
// home is also in globals.css, for the picture and the words that are there before the scene.
export function framing(w: number, h: number, place: Place, wide = w >= 1024, seen = h) {
  const content = Math.min(1328, w) - (w >= 640 ? 48 : 40) // the column of `page` in styles.ts
  const left = (w - content) / 2
  const [across, floor, height] =
    place === 'home'
      ? wide ? [0.73, Math.min(196, h * 0.215), Math.min(h * 0.61, 560)] : [0.7, 64, Math.min(h * 0.36, 340)]
      : wide ? [0.83, h * 0.225, h * 0.62] : [0.5, 56, h - 96]
  return { left, x: wide ? left + content * across : w * across, y: h - floor, scale: height / H, middle: h - seen / 2 }
}

// How high the wall of a closing door is on wide screens, so that the text on it ends above the floor.
export const closingHeight = (text: number) => Math.max(460, Math.ceil((text + 12) / 0.74))

export const FOV = 26
const EYE = 1.32 // how high the camera is
const END = 0.35 // where the way ends, in front of the wall. The opening is wider than the window long before that
export const ROOM = 1.6 // how far behind the wall the first words inside stand

const mix = (a: number, b: number, t: number) => a + (b - a) * t
// 0 up to a, 1 from b, and soft at both ends.
export const part = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// What a visitor sees after a part (0 to 1) of the way through the front door. The 3D scene and the text on both sides of the wall
// use the same numbers, so they move as one.
export function look(walk: number, frame: Frame, w: number, h: number, pointer = { x: 0, y: 0 }) {
  const focal = h / 2 / Math.tan((FOV * Math.PI) / 360)
  const start = focal / frame.scale
  const go = part(walk, 0.1, 0.92) // the door opens first
  const z = start * (END / start) ** go // each moment takes the same share of what is left, so nothing rushes at the end
  const centred = part(go, 0, 0.7)
  const scale = focal / z // of the wall
  const x = mix(frame.x, w / 2, centred)
  const y = mix(frame.y - EYE * frame.scale, frame.middle, centred) + EYE * scale
  const camera = { x: W / 2 - (0.5 - pointer.x * 0.32) * (1 - centred), y: EYE + pointer.y * 0.08 * (1 - centred), z }
  const behind = focal / (z + ROOM)
  return {
    go,
    camera,
    // The foot of the door, and the size of the wall.
    x, y, scale,
    // The middle of the first words inside, and their size: 1 at the end.
    room: { x: x + (W / 2 - camera.x) * (behind - scale), y: y - camera.y * scale + (camera.y - EYE) * behind, scale: (END + ROOM) / (z + ROOM) },
  }
}
