// The wall behind the front door, with a shelf on it. The light that falls on it comes through the door the visitor came in by.
// It has its own canvas under the one of the door, and the same camera (`look` in door/frame.ts), so both are one picture.
import {
  BoxGeometry, type BufferGeometry, CanvasTexture, CircleGeometry, Color, CustomToneMapping, CylinderGeometry, DirectionalLight, Group, HemisphereLight, LatheGeometry, type Material,
  MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Scene, ShaderChunk, SRGBColorSpace, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Step } from '../door/door.tsx'
import { FOV, part, ROOM, W, WIDE } from '../door/frame.ts'
import { GLSL } from '../door/light.ts'
import '../door/surfaces.ts' // the tone of the picture
import { phoneScreen } from './phone.ts'
import { glassOf, plate } from './plate.ts'
import { clock, COINS, LONG, shelf } from './story.ts'

// In metres, from the middle of the board. The whole set is scaled to the window.
const LONGEST = 0.66, DEEP = 0.12, THICK = 0.024, R = 0.049, GAP = 0.121, LEAN = 0.16
const TOWARDS = new Vector3(0.46, 0.3, 0.84).normalize() // towards the light, and the way out
const PATCH = { left: -0.36, right: 0.36, top: 0.27 } // the light on the wall when the door is wide open
const PHONE = { w: 0.095, h: 0.2 }
const SHADE = 0.75 // how far in front of the wall the door is that shapes the light

const WARM = new Color('#ffce92'), DAY = new Color('#fff1dc'), HOT = new Color('#ff3519')
const TONES = { wall: ['#404341', '#eceeec'], wood: ['#735644', '#c9ab86'], mark: ['#6d7a77', '#fbfcfb'] } as const

const { lerp, clamp } = MathUtils

const set = { value: new Vector4() } // where the shelf is on the wall, and its scale. w: the left edge of the light
const glow = { value: new Color() } // what the lit wall throws back into the room
const hot = { value: 0 } // red light takes the other colours out of the wall, or it would be pink by day
// after: the light gets weaker towards the floor, and a little of it hangs around its edges.
const SUNBEAM = ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  `getDirectionalLightInfo( directionalLight, directLight );
  directLight.color *= 1. - smoothstep(.1, .2, off); // there is no shadow map further out`,
)
const WHERE = `
  vec2 a = (vWorld.xy - uSet.xy) / uSet.z;
  float off = length(max(vec2(max(uSet.w - a.x, a.x - ${PATCH.right}), a.y - ${PATCH.top}), 0.));`
const AFTER = `
  reflectedLight.directDiffuse *= mix(1.12, .42, smoothstep(${PATCH.top}, -.75, a.y));
  if (vWorld.z < ${-ROOM + 0.001}) reflectedLight.indirectDiffuse *= 1. - uHot * .62 * smoothstep(-.004, .005, min(min(a.x - uSet.w, ${PATCH.right} - a.x), ${PATCH.top} - a.y));
  reflectedLight.indirectDiffuse += uGlowIn * (.16 * exp(-off * 9.) + .05 * exp(-off * 2.2)) * material.diffuseContribution;`
function onWall(material: MeshStandardMaterial, key: string, before: string) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uSet: set, uGlowIn: glow, uHot: hot })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.)).xyz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld; uniform vec4 uSet; uniform vec3 uGlowIn; uniform float uHot;\n${GLSL}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${before}`).replace('#include <lights_fragment_begin>', `${WHERE}\n${SUNBEAM}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${AFTER}`)
  }
  material.customProgramCacheKey = () => key
  return material
}

function draw2d(size: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d')!)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export type Room = Awaited<ReturnType<typeof createRoom>>

// ends: on phones, where the words over the shelf and over the phone end, in pixels from the top of the window. Things stand below them.
type Options = { message: string; buttons: string[]; bot?: string; ends: () => { shelf: number; phone: number }; onLost: () => void }
export async function createRoom(box: HTMLElement, { message, buttons, bot, ends, onLost }: Options) {
  const dark = () => document.documentElement.dataset.theme === 'dark'
  const logo = new Image(512, 512)
  logo.src = '/tokens/USDC.svg'
  await Promise.all([logo.decode(), document.fonts.ready])

  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.toneMapping = CustomToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.domElement.className = 'block size-full'
  renderer.domElement.addEventListener('webglcontextlost', onLost)
  box.append(renderer.domElement)

  const scene = new Scene()
  const camera = new PerspectiveCamera()
  const pmrem = new PMREMGenerator(renderer)
  const around = pmrem.fromScene(new RoomEnvironment(), 0.03)
  pmrem.dispose()

  // ---------------------------------------------------------------- materials
  const wall = onWall(new MeshStandardMaterial({ roughness: 0.95, dithering: true }), 'room-wall', `
    vec2 q = vWorld.xy * 58.; float e = .5;
    float h0 = noise(q), hx = noise(q + vec2(e, 0)), hy = noise(q + vec2(0, e));
    normal = normalize(normal + vec3(h0 - hx, h0 - hy, 0) * .075 * smoothstep(.02, .004, fwidth(vWorld.x)));
    vec2 s = (vWorld.xy - uSet.xy) / uSet.z;
    float near = length(max(abs(s + vec2(0, .012)) - vec2(${LONGEST / 2}, .012), 0.));
    diffuseColor.rgb *= (1. + (noise(vWorld.xy * 1.1) * .6 + noise(vWorld.xy * 2.7) * .4 - .5) * .06) * (1. - .3 * exp(-near * 16.)) * mix(1., .84, smoothstep(.3, 1.3, length(s)));`)
  const wood = onWall(new MeshStandardMaterial({ roughness: 0.55, dithering: true }), 'room-wood', `
    vec2 g = (vWorld.xz - vec2(uSet.x, 0)) / uSet.z + vec2(3., abs(normal.y) < .5 ? vWorld.y * 1.4 : 0.);
    float slow = fbm(g * vec2(1.6, 14.)), rings = g.y * 70. + slow * 7.;
    float grain = .5 + .13 * sin(rings * 6.2832) + (noise(g * vec2(6., 420.)) - .5) * .4 + (slow - .47) * .7;
    diffuseColor.rgb *= mix(.72, 1.16, clamp(grain, 0., 1.));
    roughnessFactor += .15 * (grain - .5);`)
  const brass = new MeshStandardMaterial({ color: '#cfae74', metalness: 1, roughness: 0.27, envMap: around.texture })
  const edge = new MeshStandardMaterial({ color: '#1553b4', metalness: 0.6, roughness: 0.3, envMap: around.texture, envMapIntensity: 0.4 })
  const print = draw2d(512, c => c.drawImage(logo, 0, 0, 512, 512))
  // It shines a little by itself, so it can be read in the dark.
  const face = new MeshStandardMaterial({ map: print, emissiveMap: print, emissive: '#ffffff', emissiveIntensity: 0.16, color: '#c2c2c2', roughness: 0.45, metalness: 0, envMap: around.texture, envMapIntensity: 0.12 })
  // Where a coin stood the wall is clean, and dust lies around it.
  const mark = new MeshStandardMaterial({
    roughness: 1, transparent: true, depthWrite: false,
    alphaMap: draw2d(512, c => {
      c.fillStyle = '#000'
      c.fillRect(0, 0, 512, 512)
      const clean = c.createRadialGradient(256, 256, 0, 256, 256, 214)
      for (const [at, light] of [[0, 120], [0.8, 135], [0.93, 190], [0.97, 215], [1, 0]]) clean.addColorStop(at, `rgb(${light} ${light} ${light})`)
      c.fillStyle = clean
      c.fillRect(0, 0, 512, 512)
    }),
  })
  const dust = new MeshStandardMaterial({
    color: '#0c1110', roughness: 1, transparent: true, depthWrite: false,
    alphaMap: draw2d(512, c => {
      const ring = c.createRadialGradient(256, 256, 0, 256, 256, 256)
      for (const [at, light] of [[0, 0], [0.8, 0], [0.84, 78], [0.9, 34], [1, 0]]) ring.addColorStop(at, `rgb(${light} ${light} ${light})`)
      c.fillStyle = ring
      c.fillRect(0, 0, 512, 512)
    }),
  })
  const invisible = new MeshStandardMaterial({ colorWrite: false, depthWrite: false })

  // ---------------------------------------------------------------- things
  const solid = (geometry: BufferGeometry, material: Material) => {
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
  const back = new Mesh(new PlaneGeometry(30, 30), wall)
  back.position.z = -ROOM
  back.receiveShadow = true

  const all = new Group() // everything that has the size of the shelf
  all.position.z = -ROOM
  all.add(solid(new BoxGeometry(LONGEST, THICK, DEEP).translate(0, -THICK / 2, DEEP / 2), wood))
  for (const x of [-0.23, 0.23]) {
    all.add(
      solid(new CylinderGeometry(0.0055, 0.0055, DEEP - 0.03, 20).rotateX(Math.PI / 2).translate(x, -THICK - 0.0055, (DEEP - 0.03) / 2), brass),
      solid(new CylinderGeometry(0.013, 0.013, 0.005, 28).rotateX(Math.PI / 2).translate(x, -THICK - 0.0055, 0.0025), brass),
    )
  }
  const T = 0.0055 // half as thick as a coin
  const rim = [[0, -T], [R - 0.0015, -T], [R, -T + 0.0015], [R, T - 0.0015], [R - 0.0015, T], [R - 0.005, T], [R - 0.0056, T - 0.0009], [0, T - 0.0009]]
  const body = new LatheGeometry(rim.map(([r, y]) => new Vector2(r, y)), 72).rotateX(Math.PI / 2)
  const front = new CircleGeometry(R - 0.0055, 72).translate(0, 0, T - 0.0006)
  const spot = new PlaneGeometry(R * 2 * (256 / 214), R * 2 * (256 / 214))
  const spotOf = (i: number) => (i - COINS / 2) * GAP // the phone has the first one
  const rest = Array.from({ length: COINS }, (_, i) => new Vector3(spotOf(i + 1), R * Math.cos(LEAN) + 0.001, R * Math.sin(LEAN) + T * 1.4))
  const coins = rest.map(at => {
    const coin = new Group()
    coin.add(solid(body, edge), solid(front, face))
    all.add(coin)
    for (const [material, z] of [[dust, 0.0008], [mark, 0.0012]] as const) {
      const trace = new Mesh(spot, material)
      trace.position.set(at.x, at.y + 0.001, z)
      trace.receiveShadow = true
      all.add(trace)
    }
    return coin
  })

  // The phone was there all the time. An approval for USDC takes only USDC.
  const phone = new Group()
  const [chat, chosen] = [false, true].map(pressed => phoneScreen(message, buttons, bot, pressed))
  const display = new MeshBasicMaterial({ map: chat })
  const shell = new MeshStandardMaterial({ color: '#1b2221', metalness: 0.4, roughness: 0.38, envMap: around.texture, envMapIntensity: 0.5 })
  phone.add(solid(plate(PHONE.w, PHONE.h, 0.0148, 0.01).translate(0, PHONE.h / 2, -0.01), shell), new Mesh(glassOf(PHONE.w - 0.0065, PHONE.h - 0.0065, 0.0116).translate(0, PHONE.h / 2, 0.0002), display))
  phone.position.set(spotOf(0), 0.002, 0.042)
  const shine = new PointLight('#cfeeea', 0, 0, 2)
  shine.position.set(spotOf(0), 0.12, 0.17)
  all.add(phone, shine)

  // The light comes through a door that nobody sees. Three boards leave its opening.
  const sun = new DirectionalLight()
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 3.5
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 0.004
  const boards = [new BoxGeometry(6, 8, 0.001).translate(-3, 0, 0), new BoxGeometry(6, 8, 0.001).translate(3, 0, 0), new BoxGeometry(12, 4, 0.001).translate(0, 2, 0)].map(g => {
    const board = new Mesh(g, invisible)
    board.castShadow = true
    all.add(board)
    return board
  })
  const away = TOWARDS.clone().multiplyScalar(SHADE / TOWARDS.z)
  boards[1].position.set(PATCH.right + away.x, 0, SHADE)
  boards[2].position.set(0, PATCH.top + away.y, SHADE)
  const sky = new HemisphereLight()
  scene.add(back, all, sun, sun.target, sky)

  // ---------------------------------------------------------------- one frame
  let step: Step | null = null
  let day = dark() ? 0 : 1
  const time = { at: 0, goal: 0 }
  const middle = { x: 0, phone: 0, y: 0 } // where the shelf stands on the screen, and how high the phone is there when the visitor looks at it

  function place() {
    const { w, h, seen } = step!
    const metre = h / 2 / Math.tan((FOV * Math.PI) / 360) / (0.35 + ROOM) // of the wall with the shelf, in pixels, at the end of the way
    const wide = matchMedia(WIDE).matches
    const column = Math.min(1328, w) - 48
    const words = ends()
    const [x, level, long] = wide ? [(w - column) / 2 + column * 0.735, seen * 0.57, Math.min(column * 0.46, seen * 0.85)] : [w / 2, 0, Math.min(w * 0.86, seen * 0.62)]
    const scale = long / metre / LONGEST
    const y = level || Math.min(seen * 0.94, Math.max(seen * 0.72, words.shelf + 12 + (PHONE.h / LONGEST) * long))
    const foot = seen * 0.93
    const phone = wide ? seen * 0.62 : Math.max(seen * 0.2, Math.min(seen * 0.46, foot - words.phone - 12))
    Object.assign(middle, { x, phone, y: wide ? seen * 0.54 : foot - phone / 2 })
    all.scale.setScalar(scale)
    all.position.set(W / 2 + (x - w / 2) / metre, 1.32 - (y - seen / 2) / metre, -ROOM)
    set.value.set(all.position.x, all.position.y, scale, 0)
    sun.target.position.copy(all.position)
    sun.position.copy(all.position).addScaledVector(TOWARDS, 3 * scale)
    Object.assign(sun.shadow.camera, { left: -1.1 * scale, right: 1.1 * scale, top: 1.1 * scale, bottom: -1.1 * scale, near: 0.5 * scale, far: 5 * scale })
    sun.shadow.camera.updateProjectionMatrix()
  }

  function draw(first = false) {
    if (!step || (!first && step.now.go < 0.12)) return // the room behind the door is still drawn by the door
    const { now, w, h, seen } = step
    const focal = h / 2 / Math.tan((FOV * Math.PI) / 360)
    camera.fov = (Math.atan(seen / 2 / focal) * 360) / Math.PI
    camera.aspect = w / seen
    camera.position.set(now.camera.x, now.camera.y, now.camera.z)
    camera.near = 0.05
    camera.far = now.camera.z + ROOM + 1
    let [offX, offY] = [w / 2 + (W / 2 - now.camera.x) * now.scale - now.x, seen / 2 + now.camera.y * now.scale - (now.y - h + seen)]
    const { open, red, gone, fresh, phone: on, buzz, near, pressed } = shelf(clock(time.at))
    if (near > 0) {
      // The visitor bends towards the phone. It ends in the middle of the place where the shelf was.
      const { x: size } = all.scale
      const at = { x: all.position.x + spotOf(0) * size, y: all.position.y + (PHONE.h / 2) * size, z: all.position.z + 0.04 * size }
      const far = camera.position.z - at.z
      const from = { x: w / 2 + ((at.x - camera.position.x) * focal) / far - offX, y: seen / 2 - ((at.y - camera.position.y) * focal) / far - offY }
      const close = far * ((focal * PHONE.h * size) / far / middle.phone) ** near
      camera.position.set(lerp(camera.position.x, at.x, near), lerp(camera.position.y, at.y + 0.01, near), at.z + close)
      offX = w / 2 + ((at.x - camera.position.x) * focal) / close - lerp(from.x, middle.x, near)
      offY = seen / 2 - ((at.y - camera.position.y) * focal) / close - lerp(from.y, middle.y, near)
    }
    camera.setViewOffset(w, seen, offX, offY, w, seen)
    boards[0].position.set(lerp(PATCH.right, PATCH.left, open) + away.x, 0, SHADE)
    coins.forEach((coin, i) => {
      const way = gone[i]
      const lift = Math.sin(Math.min(1, way * 4) * (Math.PI / 2)) * 0.012
      coin.visible = way < 0.94 && fresh[i] < 1 // behind the camera, or not here yet
      coin.position.copy(rest[i]).addScaledVector(TOWARDS, way * way * 2.3)
      coin.position.x += fresh[i] * 1.1 // from the side, so it does not cross the words on a phone
      coin.position.y += lift + Math.sin(fresh[i] * Math.PI * 0.5) * 0.3
      coin.position.z += Math.sin(fresh[i] * Math.PI) * 0.12
      coin.rotation.set(-LEAN * (1 - Math.min(1, way * 3)), way * way * (4 + i * 0.4), way * 0.5 * (i % 2 ? 1 : -1))
    })
    display.map = pressed ? chosen : chat
    display.color.setScalar(on)
    shine.intensity = on * lerp(0.05, 0.03, day) * all.scale.x ** 2
    phone.rotation.set(-0.13, 0, Math.sin(time.at * 260) * 0.012 * buzz)
    sun.color.lerpColors(WARM, DAY, day).lerp(HOT, red)
    sun.intensity = Math.PI * lerp(3.3, 0.5, day) * lerp(1, 1.3, red)
    glow.value.copy(sun.color).multiplyScalar(lerp(3, 0.5, day) * (0.35 + 0.65 * open) * part(open, 0, 0.12))
    set.value.w = lerp(PATCH.right, PATCH.left, open)
    sky.intensity = Math.PI * lerp(0.36, 0.86, day) * lerp(1, 0.8, red)
    hot.value = red * day
    sky.color.set(day > 0.5 ? '#ffffff' : '#b9d0d2')
    sky.groundColor.set(day > 0.5 ? '#b9bab4' : '#3c4a49')
    for (const [material, [night, light]] of [[wall, TONES.wall], [wood, TONES.wood], [mark, TONES.mark]] as const) material.color.set(day > 0.5 ? light : night)
    brass.envMapIntensity = lerp(0.35, 0.9, day)
    dust.opacity = lerp(1, 0.55, day)
    renderer.render(scene, camera)
  }

  // ---------------------------------------------------------------- it draws when something changes, and then rests
  let id = 0, last = 0, size = '', said: ((t: number) => void) | null = null
  const loop = (now: number) => {
    const dt = clamp((now - last) / 1000, 0, 0.05)
    last = now
    const left = time.goal - time.at
    time.at = Math.abs(left) < 0.0008 || Math.abs(left) > 1.5 ? time.goal : time.at + left * (1 - Math.exp(-dt * 8))
    said?.(time.at)
    draw()
    id = time.at === time.goal ? 0 : requestAnimationFrame(loop)
  }
  const wake = () => {
    if (id) return
    last = performance.now()
    id = requestAnimationFrame(loop)
  }
  const themed = new MutationObserver(() => {
    day = dark() ? 0 : 1
    wake()
  })
  themed.observe(document.documentElement, { attributeFilter: ['data-theme'] })

  await renderer.compileAsync(scene, camera)

  return {
    onSaid: (call: (t: number) => void) => void (said = call),
    // The visitor is somewhere on the way through the door. The door calls this with each picture it draws, so both are drawn together.
    step(next: Step) {
      const same = step && step.walk === next.walk && step.now.camera.x === next.now.camera.x && step.now.camera.y === next.now.camera.y
      step = next
      const fits = `${next.w} ${next.h} ${next.seen} ${devicePixelRatio}`
      if (fits !== size) {
        size = fits
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(5.2e6 / (next.w * next.seen))))
        renderer.setSize(next.w, next.seen, false)
        place()
        return draw(true) // also when nobody sees it yet, so the first picture does not hold up the scroll
      }
      if (!same) draw()
    },
    // The story goes on.
    tell(t: number) {
      time.goal = clamp(t, 0, LONG)
      wake()
    },
    dispose() {
      cancelAnimationFrame(id)
      themed.disconnect()
      renderer.domElement.removeEventListener('webglcontextlost', onLost)
      scene.traverse(thing => thing instanceof Mesh && thing.geometry.dispose())
      around.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
