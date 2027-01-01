// One door with real light and shadow. It is the front door of the home page, and the door that shuts after a revoke.
import { type BufferGeometry, Color, CustomToneMapping, DirectionalLight, Group, type Material, Mesh, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { DEPTH, FOV, type Frame, framing, look, part, type Place, W, WIDE } from './frame.ts'
import { uniforms } from './light.ts'
import { createMotion, REST } from './motion.ts'
import * as shapes from './shapes.ts'
import * as surface from './surfaces.ts'

const SUN = new Vector3(-0.7, 0.34, 0.63) // towards the light
const WIDE_OPEN = 1.85 // for a visitor who goes through
const PACE = 1.4 // the most of the way a visitor goes in a second, so a link in or out is still a walk
const OPEN = 0.5 // how far the door stands open before it shuts
const WARM = new Color('#ffdfb0'), HOT = new Color('#ff3a1c') // hot only when something could be taken
const NIGHT = new Color('#a9c4c6'), DAY = new Color('#fff3e2')

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))

// onWalk: a visitor is this part of the way through the door, and the pointer is there. It comes with each picture.
// seen: how much of the wall fits into the window, in pixels.
export type Hooks = { onWalk?: (walk: number, pointer: { x: number; y: number }) => void; seen?: () => number }
export type DoorScene = Awaited<ReturnType<typeof createScene>>

// Throws when the browser has no WebGL.
export async function createScene(box: HTMLElement, place: Place, { onFrame, onLost, onWalk, seen: inView }: Hooks & { onFrame: (frame: Frame) => void; onLost: () => void }) {
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const dark = () => document.documentElement.dataset.theme === 'dark'
  const motion = createMotion(still)
  const { s, to } = motion
  const home = place === 'home'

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
  const parts = shapes.door()
  const leaf = new Group()
  leaf.position.z = -DEPTH
  leaf.add(...parts.painted.map(g => solid(g, surface.paint)), solid(parts.knob, surface.metal))
  const haze = new Mesh(parts.haze, surface.haze)
  const shade = [shapes.sideWindow(), shapes.sideWall()].map(g => new Mesh(g, surface.invisible))
  for (const mesh of shade) mesh.castShadow = true

  const sun = new DirectionalLight()
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 3
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.01
  scene.add(
    leaf, ...parts.trim.map(g => solid(g, surface.trim)), new Mesh(parts.beyond, surface.beyond), haze,
    solid(shapes.wall(), surface.wall), solid(shapes.floor(), surface.boards), ...shade, sun, sun.target,
  )

  const pmrem = new PMREMGenerator(renderer)
  const room = pmrem.fromScene(new RoomEnvironment(), 0.03)
  surface.reflect(room.texture)
  pmrem.dispose()

  // ---------------------------------------------------------------- one frame
  let frame = framing(1, 1, place)
  let size = { w: 1, h: 1 }
  let quality = 1
  let held = false
  const way = { at: 0, goal: 0 } // how far the visitor has gone in
  const pointer = { x: 0, y: 0, goalX: 0, goalY: 0 }

  function draw() {
    const { w, h } = size
    const { x, y, scale } = frame
    // The camera always looks straight at the wall, so upright lines stay upright. Shifting the picture does the framing.
    const now = look(way.at, frame, w, h, pointer)
    camera.position.set(now.camera.x, now.camera.y, now.camera.z)
    camera.aspect = w / h
    camera.near = camera.position.z * 0.2
    camera.far = camera.position.z * 3 + 10
    camera.setViewOffset(w, h, w / 2 + (W / 2 - camera.position.x) * now.scale - now.x, h / 2 + camera.position.y * now.scale - now.y, w, h)
    haze.position.z = Math.min(0, camera.position.z * 0.8 - 2.6) // the air stays in front of the camera
    uniforms.uAir.value = 1 - part(now.go, 0.1, 0.42)
    surface.beyond.opacity = 1 - part(now.go, 0.16, 0.42) // the page behind the canvas shows through the door
    onWalk?.(way.at, pointer)
    if (now.go === 1) return // the wall is behind the visitor

    // Shadows are drawn for what is in the picture, plus a margin for the boards in front of the wall.
    const half = Math.max(w, h) / scale / 2 + 3
    sun.target.position.set(W / 2 + (w / 2 - x) / scale, (y - h / 2) / scale, 0)
    sun.position.copy(sun.target.position).addScaledVector(SUN, half * 3.4)
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: half * 7 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.color.lerpColors(NIGHT, DAY, s.day)
    sun.intensity = mix(1.5, 1.15, s.day)

    leaf.rotation.y = s.angle
    haze.visible = s.light > 0.002
    uniforms.uDoor.value.set(s.angle, s.light)
    uniforms.uEdge.value.set(W * Math.cos(s.angle), -DEPTH - W * Math.sin(s.angle))
    uniforms.uGlow.value.lerpColors(WARM, HOT, s.red)
    surface.setDay(s.day)
    renderer.render(scene, camera)
  }

  // The door opens wide while the visitor comes closer, and the light goes on behind it.
  const ajar = () => REST + (WIDE_OPEN - REST) * part(way.at, 0, 0.42)
  const glow = () => (dark() ? 1 : part(way.at, 0, 0.3)) // by day the room behind the front door is dark at first
  function onTheWay() {
    if (!held) motion.swing(ajar(), 46, 11)
    to('light', glow(), 0)
  }

  // The picture follows the pointer a little. Says if it is still on its way.
  function follow(dt: number) {
    let busy = false
    const ease = (from: number, goal: number) => {
      if (still() || Math.abs(goal - from) < 0.002) return goal
      busy = true
      return from + (goal - from) * (1 - Math.exp(-dt * 3.5))
    }
    pointer.x = ease(pointer.x, still() ? 0 : pointer.goalX)
    pointer.y = ease(pointer.y, still() ? 0 : pointer.goalY)
    if (way.at !== way.goal) {
      const left = way.goal - way.at
      way.at = Math.abs(left) < 0.0005 ? way.goal : way.at + clamp(left * (1 - Math.exp(-dt * 7)), -dt * PACE, dt * PACE)
      onTheWay()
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
    const busy = follow(dt)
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
    frame = framing(size.w, size.h, place, matchMedia(WIDE).matches, inView?.())
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(5.2e6 / (size.w * size.h))) * quality)
    renderer.setSize(size.w, size.h, false)
    onFrame(frame)
    if (ready) draw()
  }

  // ---------------------------------------------------------------- start
  const reopen = (ms: number) =>
    setTimeout(() => {
      if (held) return
      motion.swing(ajar(), 7, 2.4)
      wake()
    }, ms)
  // The visitor scrolls. atOnce: without the way there, when the page starts further down, or has gone on before the walk was over.
  // Who comes back from further down, with the last button of the page, walks out through the door.
  function walk(goal: number, atOnce = goal > 2 || (!seen && goal >= 1)) {
    way.goal = Math.min(goal, 2)
    if (!seen && goal < 1) way.at = Math.min(way.at, 1)
    if (atOnce && way.at !== way.goal) {
      way.at = way.goal
      motion.jump(ajar())
      onTheWay()
      draw()
    }
    wake()
  }
  const resized = new ResizeObserver(fit)
  const visible = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting
    walk(way.goal)
  })
  const themed = new MutationObserver(() => {
    to('day', dark() ? 0 : 1, 900)
    if (home) to('light', glow(), 900)
    wake()
  })
  const moved = (e: PointerEvent) => {
    pointer.goalX = (e.clientX / innerWidth) * 2 - 1
    pointer.goalY = (e.clientY / innerHeight) * 2 - 1
    wake()
  }
  function dispose() {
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

  fit()
  // Building the shaders takes a second or more. In the background it does not freeze the page.
  await renderer.compileAsync(scene, camera)
  // Only now, because somebody can switch the theme in that second, and from here on `themed` sees it.
  s.day = dark() ? 0 : 1
  s.light = home ? glow() : 0
  ready = true
  resized.observe(box)
  visible.observe(box)
  themed.observe(document.documentElement, { attributeFilter: ['data-theme'] })
  addEventListener('pointermove', moved)
  wake()

  return {
    dispose,
    angle: () => s.angle,
    walk,
    // A hand on the front door. It never stays shut.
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
    // After a revoke: the door stands open, there at once.
    meet(now: boolean) {
      motion.jump(OPEN)
      to('light', 1, 0)
      to('red', now ? 1 : 0, 0)
      wake()
    },
    shut() {
      motion.swing(0, 58, 7.5)
      to('light', 0, 900)
      wake()
    },
  }
}
