import { ExtrudeGeometry, Shape, ShapeGeometry } from 'three'

// A flat thing with round corners, and the picture on it.
function softRect(w: number, h: number, r: number) {
  const [x, y] = [w / 2, h / 2]
  return new Shape().moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0).lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2).lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI).lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5)
}
const BEVEL = 0.0018
export const plate = (w: number, h: number, r: number, thick: number) =>
  new ExtrudeGeometry(softRect(w, h, r), { depth: thick - 2 * BEVEL, bevelSize: BEVEL, bevelOffset: -BEVEL, bevelThickness: BEVEL, bevelSegments: 4, curveSegments: 16 }).translate(0, 0, BEVEL)
export function glassOf(w: number, h: number, r: number) {
  const geometry = new ShapeGeometry(softRect(w, h, r), 16)
  const { uv, position } = geometry.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5)
  return geometry
}
