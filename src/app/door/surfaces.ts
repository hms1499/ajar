import { BackSide, Color, CustomBlending, MeshBasicMaterial, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, ShaderChunk, ShaderMaterial, type Texture } from 'three'
import { GLSL, lit, uniforms } from './light.ts'

// Colours stay as they are up to 72% and then roll off to white. Dark parts are left alone, so the night does not turn into flat black.
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 c ) {
    c *= toneMappingExposure;
    float peak = max(c.r, max(c.g, c.b));
    if (peak < .72) return c;
    float p = 1. - .0784 / (peak - .44);
    return mix(c * p / peak, vec3(p), 1. - 1. / (.18 * (peak - p) + 1.));
  }`,
)

// Fine plaster: barely there, but the light catches it.
export const wall = lit(new MeshStandardMaterial({ roughness: 0.94, dithering: true }), 'wall', {
  before: `
    if (vWorld.z > -.001) {
      vec2 q = vWorld.xy * 58.; float e = .5;
      float h0 = noise(q), hx = noise(q + vec2(e, 0)), hy = noise(q + vec2(0, e));
      normal = normalize(normal + vec3(h0 - hx, h0 - hy, 0) * .075 * smoothstep(.02, .004, fwidth(vWorld.x)));
      diffuseColor.rgb *= 1. + (noise(vWorld.xy * 1.1) * .6 + noise(vWorld.xy * 2.7) * .4 - .5) * .06;
    }`,
})

export const boards = lit(new MeshStandardMaterial({ dithering: true }), 'boards', {
  // Oak that runs towards the viewer. The front of a floor slab is plain grey.
  before: `
    float grain = .5, board = 0.;
    if (normal.y < .5) diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(.4)));
    else {
      float w = .165, bx = vWorld.x / w + 40.; float id = floor(bx), fx = fract(bx);
      float len = 1.9, off = hash(vec2(id, 3.)) * len; float idz = floor((vWorld.z + off) / len), fz = fract((vWorld.z + off) / len);
      board = hash(vec2(id, idz));
      vec2 g = vec2(fx * w + board * 9., vWorld.z + board * 31.);
      float slow = fbm(g * vec2(3.2, .42)), rings = g.x * 24. + slow * 7.;
      float fine = clamp(1.6 - fwidth(vWorld.x) * 260., 0., 1.);
      grain = .5 + .13 * sin(rings * 6.2832) * (.4 + .6 * noise(g * vec2(9., .8))) + (noise(g * vec2(170., 2.6)) - .5) * .42 * fine + (slow - .47) * .7;
      diffuseColor.rgb *= mix(.66, 1.2, clamp(grain, 0., 1.)) * (.84 + .3 * board);
      float px = fwidth(vWorld.x) / w, pz = fwidth(vWorld.z) / len;
      float seam = max(1. - smoothstep(.006, .006 + px * 1.2, min(fx, 1. - fx)), 1. - smoothstep(.0009, .0009 + pz * 1.5, min(fz, 1. - fz)));
      diffuseColor.rgb *= 1. - .5 * seam;
      roughnessFactor = .4 + .2 * grain;
      normal = normalize(normal + vec3((board - .5) * .014, 0, (grain - .5) * .02));
    }`,
  // The bright gap mirrors in the varnish. Long and soft, because the boards are not a mirror.
  after: `
    vec3 v = normalize(cameraPosition - vWorld), r = reflect(-v, normal);
    if (normal.y > .5 && uDoor.w > .001 && uDoor.z > .001 && fromHinge.z > 0. && abs(fromHinge.x) < 4. && abs(fromHinge.y) < .1 && r.z < -.02) {
      vec2 az = gapEdges(fromHinge), el = heights(fromHinge, .5 * (az.x + az.y));
      float a = atan(r.x, -r.z), up = atan(r.y, length(r.xz)), b = .035 + .05 * grain;
      float cover = max(smoothstep(az.x - b, az.x + b, a) - smoothstep(az.y - b, az.y + b, a), 0.) * (1. - smoothstep(el.y - .12, el.y + .12, up));
      reflectedLight.directSpecular += uGlow * uDoor.w * cover * (.04 + .96 * pow(1. - max(dot(v, normal), 0.), 5.)) * 2.6;
    }`,
})

export const trim = lit(new MeshStandardMaterial({ roughness: 0.5 }), 'trim')
export const paint = lit(new MeshStandardMaterial({ roughness: 0.42, dithering: true }), 'paint', {
  before: 'float brush = noise(vWorld.yx * vec2(9., 210.)); normal = normalize(normal + vec3((brush - .5) * .022, 0, 0)); roughnessFactor += (brush - .5) * .1;',
})
export const metal = new MeshStandardMaterial({ color: '#cfae74', metalness: 1, roughness: 0.27 })

// The room behind the door. By day it only gets what falls in from our side, so it is dark.
export const beyond = lit(new MeshStandardMaterial({ color: '#7c8280', roughness: 1, side: BackSide }), 'beyond', {
  after: `
    vec3 lampAt = fromHinge - vec3(1.35, 1.75, -3.3);
    totalEmissiveRadiance += uGlow * uDoor.w * (.3 + 1.05 * exp(-dot(lampAt, lampAt) * .42)) * (normal.y > .5 ? .55 : 1.);`,
})
export const invisible = new MeshStandardMaterial({ colorWrite: false, depthWrite: false }) // it only throws a shadow

// Laid over the picture instead of added to it, so red light also shows on a white wall by day.
const over = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const

// Light in the air in front of the big door, and the glare around its gap, as in a lens.
export const haze = new ShaderMaterial({
  ...over,
  uniforms,
  vertexShader: 'varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `
    #include <common>
    varying vec3 vWorld; ${GLSL}
    void main() {
      vec3 hinge = vec3(uDoor.xy, 0), dir = normalize(vWorld - cameraPosition), p0 = vWorld - hinge;
      float wall = p0.z / -dir.z, end = wall, acc = 0.;
      if (abs(p0.x) < 3.8 && p0.y > -.6 && p0.y < 3.4) {
        if (dir.y < 0.) end = min(end, max(p0.y, 0.) / -dir.y); // the floor
        const int N = 14;
        float stp = end / float(N), t = stp * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        for (int j = 0; j < N; j++) {
          vec3 p = p0 + dir * t, l = toLamp(p);
          acc += lamp(p) / dot(l, l);
          t += stp;
        }
        acc *= .34 * stp;
      }
      vec3 cam = cameraPosition - hinge, q = p0 + dir * wall;
      float x0 = min(cam.x + (uEdge.x - cam.x) * cam.z / (cam.z - uEdge.y), W);
      float d = length(max(abs(q.xy - vec2(.5 * (x0 + W), .5 * H)) - vec2(.5 * (W - x0), .5 * H), 0.));
      float glare = (.26 * exp(-d * 12.) + .05 * exp(-d * 2.4)) * smoothstep(0., .1, W - x0) * (1. - smoothstep(2.5, 6., abs(p0.x - .45)));
      vec3 g = 1. - exp(-pow(uGlow, vec3(.4545)) * uDoor.w * (acc + glare) * (1. - uFar));
      gl_FragColor = vec4(g, max(g.r, max(g.g, g.b)));
      gl_FragColor.rgb += (hash(gl_FragCoord.xy) - .5) / 255. * step(.001, gl_FragColor.a);
    }`,
})

// Seen from far away, this is what makes an open door stand out.
export const glow = new ShaderMaterial({
  ...over,
  vertexShader: `varying vec2 vAt; varying vec3 vTint;
    void main() { vAt = position.xy - vec2(.67, 1.05); vTint = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
  fragmentShader: `varying vec2 vAt; varying vec3 vTint;
    void main() {
      float d = length(max(abs(vAt) - vec2(.22, 1.05), 0.)), edge = 1. - smoothstep(4., 5.6, max(abs(vAt.x), abs(vAt.y)));
      vec3 g = 1. - exp(-vTint * (.85 * exp(-d * 1.5) + .4 * exp(-d * .75)) * edge);
      gl_FragColor = vec4(g, max(g.r, max(g.g, g.b)));
    }`,
})
export const opening = new MeshBasicMaterial()

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const tones = [[wall, '#2a3534', '#eceeec'], [trim, '#303c3a', '#f3f4f2'], [paint, '#1a6662', '#0f5c5a'], [boards, '#6d5442', '#d2bc9f']].map(([material, night, day]) => ({
  material: material as MeshStandardMaterial,
  night: new Color(night as string),
  day: new Color(day as string),
}))
const ROOM = { night: new Color(0.14, 0.18, 0.186), day: new Color(0.93, 0.945, 0.945) }

export function reflect(room: Texture) {
  for (const m of [paint, trim, metal]) m.envMap = room
}
// 0 is night, 1 is day.
export function setDay(day: number) {
  for (const { material, night, day: light } of tones) material.color.lerpColors(night, light, day)
  uniforms.uRoom.value.lerpColors(ROOM.night, ROOM.day, day)
  paint.envMapIntensity = mix(0.1, 0.32, day)
  trim.envMapIntensity = mix(0.05, 0.2, day)
  metal.envMapIntensity = mix(0.5, 1.1, day)
}
