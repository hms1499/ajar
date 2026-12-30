// The page is a wall, and the wall is the hack matrix: one column for each hack, oldest on the left, and one row for each chain.
// One door is real, with real light. It stands wherever the camera goes. All others are simple copies.
import {
  BufferGeometry, Color, CustomToneMapping, DirectionalLight, Group, InstancedMesh, type Material, Mesh, Object3D, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { at, type Cell, DEPTH, type Frame, framing, H, PITCH, ROW, ROWS, W } from './frame.ts'
import { uniforms } from './light.ts'
import type { Look } from './look.ts'
import { createMotion, REST } from './motion.ts'
import * as shapes from './shapes.ts'
import * as surface from './surfaces.ts'

const FOV = 26
const SUN = new Vector3(-0.7, 0.34, 0.63) // towards the light
const WINDOW_GONE = 0.12 // on the way out the shadows fade, the side window is taken away, and the shadows come back
const TRAVEL = 1150 // milliseconds from the wall to a door
const SHUT = 1700 // how long a door that has just closed stays in the picture
const WIDE_OPEN = 1.05
const WARM = new Color('#ffdfb0'), HOT = new Color('#ff3a1c') // hot only when something can be taken now
const NIGHT = new Color('#a9c4c6'), DAY = new Color('#fff3e2')

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
const same = (a: Cell, b: Cell) => a.col === b.col && a.row === b.row
const cancelled = Symbol()

export type DoorScene = Awaited<ReturnType<typeof createScene>>

// Throws when the browser has no WebGL.
export async function createScene(box: HTMLElement, wall: boolean[][], start: Cell, { onFrame, onLost }: { onFrame: (frame: Frame) => void; onLost: () => void }) {
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const dark = () => document.documentElement.dataset.theme === 'dark'
  const motion = createMotion(still)
  const { s, to } = motion

  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.toneMapping = CustomToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const canvas = renderer.domElement
  canvas.className = 'block size-full'
  canvas.addEventListener('webglcontextlost', onLost)
  box.append(canvas)

  // ---------------------------------------------------------------- things
  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV)
  const solid = (geometry: BufferGeometry, material: Material) => {
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }

  const parts = shapes.big()
  const door = new Group() // moves to the door in front of the camera
  const leaf = new Group()
  leaf.position.z = -DEPTH
  leaf.add(...parts.painted.map(g => solid(g, surface.paint)), solid(parts.knob, surface.metal))
  const haze = new Mesh(parts.haze, surface.haze)
  const sideWindow = new Mesh(shapes.sideWindow(), surface.invisible)
  sideWindow.castShadow = true
  door.add(leaf, ...parts.trim.map(g => solid(g, surface.trim)), new Mesh(parts.beyond, surface.beyond), haze, sideWindow)

  const facade = solid(new BufferGeometry(), surface.wall) // gets its shape in `stand`
  const slabGeometry = shapes.slab(wall.length)
  const slabs = Array.from({ length: ROWS }, (_, row) => {
    const slab = solid(slabGeometry, surface.boards)
    slab.position.y = -row * ROW
    return slab
  })

  const sun = new DirectionalLight()
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 3
  sun.shadow.bias = -0.0004
  scene.add(door, facade, ...slabs, sun, sun.target)

  const cells = wall.flatMap((column, col) => column.flatMap((there, row) => (there ? [{ col, row, ...at({ col, row }), open: false, now: false, ajar: 0 }] : [])))
  const copies = shapes.small()
  const many = (geometry: BufferGeometry, material: Material, shadow = true) => {
    const mesh = new InstancedMesh(geometry, material, cells.length)
    mesh.frustumCulled = false
    mesh.castShadow = mesh.receiveShadow = shadow
    scene.add(mesh)
    return mesh
  }
  const small = {
    casing: many(copies.casing, surface.trim),
    leaf: many(copies.leaf, surface.paint),
    panel: many(copies.panel, surface.paint),
    knob: many(copies.knob, surface.metal),
    opening: many(copies.opening, surface.opening, false),
    glow: many(copies.glow, surface.glow, false),
  }

  const pmrem = new PMREMGenerator(renderer)
  const room = pmrem.fromScene(new RoomEnvironment(), 0.03)
  surface.reflect(room.texture)
  pmrem.dispose()

  // ---------------------------------------------------------------- state
  let look: Look = { act: 'home', focus: start, open: [], dark: [] }
  let focus = start
  let frame = framing(1, 1, wall.length)
  let size = { w: 1, h: 1 }
  let quality = 1
  const pointer = { x: 0, y: 0, goalX: 0, goalY: 0 }
  const rows = Array.from({ length: ROWS }, () => 1)
  let torch = 0, searching = 0 // seconds the torch has been moving
  let checkingSince = 0
  let held = false
  const found = (cell: Cell) => look.open.find(o => same(o, cell))

  function stand(cell: Cell) {
    focus = cell
    const { x, y } = at(cell)
    door.position.set(x, y, 0)
    facade.geometry.dispose()
    facade.geometry = shapes.wall(wall.length, x, y)
  }

  // ---------------------------------------------------------------- one frame
  const copy = new Object3D(), tint = new Color()
  let drawn = ''
  function drawCopies() {
    const now = `${focus.col} ${focus.row} ${s.doors} ${s.far} ${s.beam > 0.01 ? searching : 0} ${cells.reduce((sum, c) => sum + c.ajar, 0)}`
    if (now === drawn) return
    drawn = now
    cells.forEach((cell, i) => {
      // They grow up from their floors in a ripple that starts at the big door, so there is never half a door.
      const out = clamp((s.doors * 1.45 - 0.2 - Math.hypot((cell.col - focus.col) / wall.length, (cell.row - focus.row) / 14)) / 0.16)
      const up = 1 - (1 - out) ** 3
      const real = same(cell, focus)
      const put = (mesh: InstancedMesh, visible: boolean, width = 1, turn = 0) => {
        copy.position.set(cell.x, cell.y, 0)
        copy.scale.set(width, up, 1).multiplyScalar(visible && up > 0 ? 1 : 0)
        copy.rotation.y = turn
        copy.updateMatrix()
        mesh.setMatrixAt(i, copy.matrix)
      }
      // The torch tries the handles around it.
      const near = s.beam * clamp(1 - Math.abs(cell.col / Math.max(wall.length - 1, 1) - torch) * (wall.length / 3))
      const rattle = near > 0 && !cell.open ? -Math.abs(Math.sin(searching * 38 + cell.col * 2 + cell.row)) * 0.09 * near : 0
      const width = 1 - 0.5 * cell.ajar // an open copy is only narrower. From there nobody sees that it did not turn
      put(small.casing, !real)
      put(small.leaf, !real, width, rattle)
      put(small.panel, !real, width, rattle)
      put(small.knob, !real, width, rattle)
      put(small.opening, !real && cell.ajar > 0.01)
      small.opening.setColorAt(i, tint.copy(cell.now ? HOT : WARM))
      put(small.glow, cell.ajar > 0.01)
      const { r, g, b } = cell.now ? HOT : WARM
      const strength = cell.ajar * s.far
      small.glow.setColorAt(i, tint.setRGB(r ** 0.4545 * strength, g ** 0.4545 * strength, b ** 0.4545 * strength))
    })
    for (const mesh of Object.values(small)) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }

  function draw() {
    const { w, h } = size
    const { near, far } = frame
    const t = s.far
    const { x: doorX, y: doorY } = at(focus)
    const scale = near.scale * (far.scale / near.scale) ** t
    const x = mix(near.x, mix(far.start, far.end, s.pan) + (doorX + W / 2) * far.scale, t)
    const y = mix(near.y, far.y - doorY * far.scale, t)
    // The camera always looks straight at the wall, so upright lines stay upright. Shifting the picture does the framing.
    camera.position.set(doorX + W / 2 - 0.5 * (1 - t) + pointer.x * 0.32, mix(doorY + 1.32, (-(ROWS - 1) * ROW) / 2, t) + pointer.y * 0.08, h / 2 / Math.tan((FOV * Math.PI) / 360) / scale)
    camera.aspect = w / h
    camera.near = camera.position.z * 0.2
    camera.far = camera.position.z * 3 + 10
    camera.setViewOffset(w, h, w / 2 + (doorX + W / 2 - camera.position.x) * scale - x, h / 2 + (camera.position.y - doorY) * scale - y, w, h)

    // Shadows are drawn for what is in the picture, plus a margin for the boards in front of the wall.
    const half = Math.max(w, h) / scale / 2 + 3
    sun.target.position.set(doorX + W / 2 + (w / 2 - x) / scale, doorY + (y - h / 2) / scale, 0)
    sun.position.copy(sun.target.position).addScaledVector(SUN, half * 3.4)
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: half * 7 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.01 + 0.05 * t
    sun.shadow.intensity = t < WINDOW_GONE ? 1 - t / WINDOW_GONE : clamp((t - WINDOW_GONE) / 0.3)
    sun.color.lerpColors(NIGHT, DAY, s.day)
    sun.intensity = mix(1.5, 1.15, s.day)
    sideWindow.visible = t < WINDOW_GONE
    slabs.forEach((slab, row) => {
      slab.visible = row === focus.row || t > 0.02
      slab.castShadow = row === focus.row || t > WINDOW_GONE
      slab.scale.z = mix(1, 0.24, clamp(t * 1.6))
    })

    leaf.rotation.y = s.angle
    haze.visible = t < 0.7 && s.light > 0.002
    uniforms.uDoor.value.set(doorX, doorY, s.angle, s.light)
    uniforms.uEdge.value.set(W * Math.cos(s.angle), -DEPTH - W * Math.sin(s.angle))
    uniforms.uGlow.value.lerpColors(WARM, HOT, s.red)
    uniforms.uTorch.value.set(mix(-4, wall.length * PITCH + 4, torch), -((ROWS - 1) * ROW) / 2 + H / 2, 11, s.beam * mix(3.2, 0.7, s.day))
    uniforms.uFar.value = t
    uniforms.uRows.value = rows
    surface.setDay(s.day)
    drawCopies()
    renderer.render(scene, camera)
  }

  // Everything that does not come from `motion`. Says if anything is still on its way.
  function step(dt: number) {
    let busy = false
    const ease = (from: number, goal: number, speed: number) => {
      if (still() || Math.abs(goal - from) < 0.002) return goal
      busy = true
      return from + (goal - from) * (1 - Math.exp(-dt * speed))
    }
    for (const cell of cells) cell.ajar = ease(cell.ajar, cell.open ? 1 : 0, 7)
    rows.forEach((level, row) => (rows[row] = ease(level, look.dark.includes(row) ? 0.22 : 1, 5)))
    pointer.x = ease(pointer.x, still() ? 0 : pointer.goalX, 3.5)
    pointer.y = ease(pointer.y, still() ? 0 : pointer.goalY, 3.5)
    if (s.beam > 0) {
      searching += dt
      torch = 0.5 - 0.5 * Math.cos((searching * Math.PI) / 1.25)
      if (look.act === 'checking') s.pan = ease(s.pan, torch, 6) // on phones the camera walks along
      busy = true
    }
    return busy
  }

  // ---------------------------------------------------------------- the loop stops when nothing moves and nobody does anything
  let id = 0, last = 0, quiet = 0, seen = true, ready = false, frames = 0, paced = 0
  function wake() {
    quiet = performance.now()
    if (id || !seen || !ready) return
    last = quiet
    frames = 0
    id = requestAnimationFrame(loop)
  }
  function loop(now: number) {
    if (now - last > 250) frames = 0 // back from another tab: that was not a slow frame
    const dt = clamp((now - last) / 1000, 0, 0.05)
    last = now
    const draught = still() ? 0 : clamp((quiet + 8000 - now) / 2000)
    motion.tick(dt, draught)
    const busy = step(dt)
    draw()
    // A slow machine gets fewer pixels, not fewer frames.
    if (++frames === 1) paced = now
    if (frames === 46) {
      if ((now - paced) / 45 > 22 && quality > 0.5) {
        quality *= 0.75
        fit()
      }
      frames = 0
    }
    id = seen && (busy || draught > 0 || motion.moving()) ? requestAnimationFrame(loop) : 0
  }
  function fit() {
    size = { w: box.clientWidth || 1, h: box.clientHeight || 1 }
    frame = framing(size.w, size.h, wall.length)
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(5.2e6 / (size.w * size.h))) * quality)
    renderer.setSize(size.w, size.h, false)
    onFrame(frame)
    if (ready) draw()
  }

  // ---------------------------------------------------------------- what the page can ask for
  function lights() {
    const here = found(focus)
    if (look.act === 'home') {
      motion.swing(REST)
      to('red', 0, 300)
      to('light', dark() ? 1 : 0, 800) // by day the room behind the door is dark
    } else if (here) {
      motion.swing(look.act === 'door' && s.far < 0.5 ? 0.5 : WIDE_OPEN, 30, 6)
      to('red', here.now ? 1 : 0, s.light > 0.05 ? 400 : 0)
      to('light', 1, 260)
    } else {
      motion.swing(0, 58, 7.5)
      to('light', 0, 900)
    }
  }

  let run = 0
  async function show(next: Look) {
    const me = ++run
    const pause = async (ms: number) => {
      if (ms > 0 && !still()) await new Promise(done => setTimeout(done, ms))
      if (me !== run) throw cancelled
      quiet = performance.now()
    }
    const away = () => (to('far', 1, TRAVEL), to('doors', 1, TRAVEL * 1.1))
    const before = look
    look = next
    for (const cell of cells) {
      const open = found(cell)
      cell.open = !!open
      if (open) cell.now = open.now
    }
    lights()
    wake()
    try {
      if (next.act === 'home') return
      if (next.act === 'checking') {
        if (before.act !== 'checking') [checkingSince, searching] = [performance.now(), 0]
        away()
        await pause(checkingSince + 650 - performance.now())
        to('beam', 1, 260)
        wake()
        return
      }
      to('beam', 0, 400)
      const justShut = before.act === 'door' && !found(focus)
      if (next.act === 'wall') {
        await pause(justShut ? SHUT : 0)
        to('pan', 1, 900)
        away()
        return wake()
      }
      // Stay at a door that is still open, unless something can be taken through another one.
      const here = found(focus)
      const target = here && (here.now || !next.open.some(o => o.now)) ? focus : next.focus
      if (same(focus, target) && s.far < 0.5 && before.act === 'door') return
      // To another door the way leads past the whole wall. After a check, give the eye a moment to see which doors opened.
      if (s.far < 1 && before.act !== 'checking') {
        await pause(justShut ? SHUT : 0)
        away()
        wake()
        await pause(TRAVEL + 250)
      } else {
        const { start, end, scale } = frame.far
        if (start !== end) to('pan', clamp((size.w / 2 - at(target).x * scale - start) / (end - start)), 700)
        await pause(Math.max(420, checkingSince + 1900 - performance.now()))
      }
      stand(target)
      const open = found(target)
      motion.jump(open ? WIDE_OPEN : 0)
      s.light = open ? 1 : 0
      s.red = open?.now ? 1 : 0
      to('far', 0, TRAVEL)
      to('doors', 0, TRAVEL * 0.8)
      motion.swing(open ? 0.5 : 0, 12, 4)
      wake()
    } catch (stop) {
      if (stop !== cancelled) throw stop
    }
  }

  const reopen = (ms: number) =>
    setTimeout(() => {
      if (held || look.act !== 'home') return
      motion.swing(REST, 7, 2.4)
      wake()
    }, ms)

  // ---------------------------------------------------------------- start
  const resized = new ResizeObserver(fit)
  const visible = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting
    if (seen) wake()
  })
  const themed = new MutationObserver(() => {
    to('day', dark() ? 0 : 1, 900)
    if (look.act === 'home') to('light', dark() ? 1 : 0, 900)
    wake()
  })
  const moved = (e: PointerEvent) => {
    pointer.goalX = (e.clientX / innerWidth) * 2 - 1
    pointer.goalY = (e.clientY / innerHeight) * 2 - 1
    wake()
  }
  function dispose() {
    run++
    ready = false
    cancelAnimationFrame(id)
    for (const observer of [resized, visible, themed]) observer.disconnect()
    removeEventListener('pointermove', moved)
    canvas.removeEventListener('webglcontextlost', onLost)
    scene.traverse(thing => thing instanceof Mesh && thing.geometry.dispose())
    room.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }

  s.day = dark() ? 0 : 1
  s.light = dark() ? 1 : 0
  stand(focus)
  fit()
  // Building the shaders takes a second or more. In the background it does not freeze the page.
  await renderer.compileAsync(scene, camera)
  ready = true
  resized.observe(box)
  visible.observe(box)
  themed.observe(document.documentElement, { attributeFilter: ['data-theme'] })
  addEventListener('pointermove', moved)
  wake()

  return {
    show,
    dispose,
    angle: () => s.angle,
    // A hand on the door of the home page.
    hold(angle: number) {
      held = true
      motion.hold(clamp(angle, 0, 1.15))
      wake()
    },
    letGo() {
      held = false
      reopen(260)
    },
    push() {
      held = false
      motion.swing(0, 62, 9)
      wake()
      reopen(620)
    },
  }
}
