// Sizes in metres, and where the door stands on the screen. Without three.js, so the page can use it before the scene has loaded.
export const W = 0.9 // a door
export const H = 2.1
export const DEPTH = 0.16 // the wall

// Tailwind's lg: from here on the scene is the backdrop, and the text stands on it. In rem, so it moves with the font size of the browser.
export const WIDE = '(width >= 64rem)'

// home: the front door. closing: the wall that comes in after a revoke.
export type Place = 'home' | 'closing'
export type Frame = ReturnType<typeof framing>

// x, y: where the foot of the door stands, in pixels. scale: how many pixels a metre has.
// home is also in globals.css, for the picture and the words that are there before the scene.
export function framing(w: number, h: number, place: Place, wide = w >= 1024) {
  const content = Math.min(1328, w) - (w >= 640 ? 48 : 40) // the column of `page` in styles.ts
  const left = (w - content) / 2
  const [across, floor, height] =
    place === 'home'
      ? wide ? [0.73, Math.min(196, h * 0.215), Math.min(h * 0.61, 560)] : [0.7, 64, Math.min(340, h * 0.7)]
      : wide ? [0.83, h * 0.225, h * 0.62] : [0.5, 56, h - 96]
  return { left, x: wide ? left + content * across : w * across, y: h - floor, scale: height / H }
}

// How high the wall of a closing door is on wide screens, so that the text on it ends above the floor.
export const closingHeight = (text: number) => Math.max(460, Math.ceil((text + 12) / 0.74))
