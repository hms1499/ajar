// The screen of the phone on the shelf, drawn as a picture.
import { CanvasTexture, SRGBColorSpace } from 'three'

const font = () => getComputedStyle(document.body).fontFamily
const INK = '#e6ecea', QUIET = '#8b9a97', CALM = '#7cc4be'

// Of the message only what comes before the advice, and then its real buttons, so it can be read at this size.
// pressed: a finger is on the first button.
export function phoneScreen(message: string, buttons: string[], bot?: string, pressed = false) {
  const text = message.split('\n\nRevoke opens')[0]
  const [w, h] = [900, 1890]
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  c.fillStyle = '#101817'
  c.fillRect(0, 0, w, h)
  c.textBaseline = 'alphabetic'
  c.fillStyle = '#17211f'
  c.fillRect(0, 0, w, 270)
  c.fillStyle = '#17413f'
  c.beginPath()
  c.arc(118, 178, 52, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = INK
  c.font = `500 54px ${font()}`
  c.fillText('A', 100, 197)
  c.font = `500 46px ${font()}`
  c.fillText('Ajar', 200, 168)
  c.fillStyle = QUIET
  c.font = `400 36px ${font()}`
  if (bot) c.fillText(`@${bot}`, 200, 220)
  // The message, broken into lines. Long addresses are cut where the line ends.
  c.font = `400 50px ${font()}`
  const room = w - 190
  const lines: string[] = []
  for (const block of text.split('\n')) {
    let line = ''
    for (const word of block.split(' ')) {
      let rest = word
      while (c.measureText(rest).width > room) {
        let n = rest.length
        while (c.measureText(rest.slice(0, n)).width > room) n--
        if (line) lines.push(line)
        lines.push(rest.slice(0, n))
        line = ''
        rest = rest.slice(n)
      }
      const next = line ? `${line} ${rest}` : rest
      if (c.measureText(next).width > room) {
        lines.push(line)
        line = rest
      } else line = next
    }
    lines.push(line)
  }
  const LINE = 68
  c.fillStyle = '#1d2a28'
  c.beginPath()
  c.roundRect(45, 330, w - 90, lines.length * LINE + 70, 36)
  c.fill()
  c.fillStyle = INK
  lines.forEach((line, i) => c.fillText(line, 95, 418 + i * LINE))
  c.textAlign = 'center'
  buttons.forEach((name, i) => {
    const y = 330 + lines.length * LINE + 94 + i * 128
    const down = pressed && i === 0
    c.fillStyle = down ? CALM : '#17413f'
    c.beginPath()
    c.roundRect(45, y, w - 90, 108, 28)
    c.fill()
    c.fillStyle = down ? '#0b1a19' : INK
    c.fillText(name, w / 2, y + 71)
  })
  texture.needsUpdate = true
  return texture
}
