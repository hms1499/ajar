// The light of the scene. A door and its frame leave an upright gap, and simple geometry says how much light a point sees
// through it. So the beam, its soft edges and the haze always match the angle of the door, without a shadow map.
import { Color, type MeshStandardMaterial, Vector2, Vector4 } from 'three'
import { DEPTH, H, ROW, ROWS, W } from './frame.ts'

export const uniforms = {
  uDoor: { value: new Vector4() }, // the big door: hinge x, floor y, angle, light behind it
  uEdge: { value: new Vector2() }, // its free edge, x and z from the hinge
  uGlow: { value: new Color() }, // the colour of the light behind it
  uRoom: { value: new Color() }, // light from all around, on our side
  uTorch: { value: new Vector4() }, // x, y, radius, strength
  uRows: { value: Array<number>(ROWS).fill(1) }, // how bright each row is. A chain that could not be read is dark
  uFar: { value: 0 },
}

export const GLSL = /* glsl */ `
#define W ${W.toFixed(2)}
#define H ${H.toFixed(2)}
#define TW ${DEPTH.toFixed(2)}
#define ROW ${ROW.toFixed(2)}
uniform vec4 uDoor;
uniform vec2 uEdge;
uniform vec3 uGlow;
uniform vec3 uRoom;
uniform vec4 uTorch;
uniform float uRows[${ROWS}];
uniform float uFar;

// A lamp behind the wall, to the right of the door: x range, y range, distance.
const vec2 LX = vec2(1.86, 2.06);
const vec2 LY = vec2(1.0, 2.0);
const float LZ = -2.3;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p) { return .5 * noise(p) + .25 * noise(p * 2.03 + 7.1) + .125 * noise(p * 4.1 + 3.7) + .0625 * noise(p * 8.2 + 1.3); }

// Left and right edge of the gap as seen from p, as angles from straight ahead. Edges behind p do not count.
vec2 gapEdges(vec3 p) {
  float lo = atan(uEdge.x - p.x, max(p.z - uEdge.y, 1e-3));
  float hi = atan(W - p.x, max(p.z + TW, 1e-3));
  if (p.z > 0.) {
    lo = max(lo, atan(-p.x, p.z));
    hi = min(hi, atan(W - p.x, p.z));
  }
  return vec2(lo, max(lo, hi));
}
// Bottom and top of the opening as seen from p.
vec2 heights(vec3 p, float mid) {
  float far = max(p.z + TW, .02) / max(cos(mid), .05);
  return vec2(atan(-p.y, far), atan(H - p.y, far));
}
// Light on a surface with normal n from an evenly bright space behind an upright slot.
float slot(vec3 n, vec2 az, vec2 el) {
  float up = .5 * (el.y - el.x) + .25 * (sin(2. * el.y) - sin(2. * el.x));
  float across = .5 * (sin(el.y) * sin(el.y) - sin(el.x) * sin(el.x));
  return max(up * (n.x * (cos(az.x) - cos(az.y)) - n.z * (sin(az.y) - sin(az.x))) + n.y * across * (az.y - az.x), 0.);
}
// How much of the lamp p can see: 0 in the shadow, 1 in the open beam, in between at the soft edges.
float lamp(vec3 p) {
  float k = p.z - LZ;
  float lo = p.x + (uEdge.x - p.x) * k / max(p.z - uEdge.y, 1e-3);
  float hi = p.x + (W - p.x) * k / max(p.z + TW, 1e-3);
  float top = p.y + (H - p.y) * k / max(p.z + TW, 1e-3);
  if (p.z > 0.) lo = max(lo, p.x - p.x * k / p.z);
  float fx = clamp((min(hi, LX.y) - max(lo, LX.x)) / (LX.y - LX.x), 0., 1.);
  float fy = clamp((min(top, LY.y) - LY.x) / (LY.y - LY.x), 0., 1.);
  return fx * fy;
}
vec3 toLamp(vec3 p) { return vec3(.5 * (LX.x + LX.y), .5 * (LY.x + LY.y), LZ) - p; }

// Everything that comes through the big door onto a surface. p is measured from its hinge.
vec3 fromDoor(vec3 p, vec3 n) {
  if (uDoor.w < .001 || uDoor.z < .001 || abs(p.x) > 7. || p.y < -.05 || p.y > 2.9 || p.z < -.9) return vec3(0);
  vec2 az = gapEdges(p);
  float sky = az.y > az.x ? slot(n, az, heights(p, .5 * (az.x + az.y))) : 0.;
  vec3 l = toLamp(p);
  float r2 = dot(l, l);
  float beam = lamp(p) * max(dot(n, l), 0.) * max(-l.z, 0.) / (r2 * r2);
  // The lit boards and the lit frame throw some of it back at the door and the wall.
  vec3 b = vec3(.38, .05, .55) - p, j = vec3(W - .02, clamp(p.y, .1, 2.), -.05) - p;
  float back = .055 * smoothstep(0., .45, uDoor.z) * max(dot(n, normalize(b)), 0.) / (dot(b, b) + .18);
  float side = .02 * smoothstep(0., .3, uDoor.z) * max(dot(n, normalize(j)), 0.) / (dot(j, j) + .03);
  return uGlow * uDoor.w * (sky * 1.5 + beam * 190. + back + side);
}

// Light from our own room. Inside the opening only the part that comes in from the front is left.
vec3 fromRoom(vec3 world, vec3 p, vec3 n) {
  if (world.z >= -.0005) {
    float y = uFar < .5 ? p.y : world.y > 0. ? world.y : mod(world.y, ROW); // height above the floor
    float corner = n.y > .5 ? 1. - .42 * exp(-p.z * 2.2) : 1. - .3 * exp(-max(y, 0.) * 2.6);
    return uRoom * PI * corner;
  }
  float dz = max(-p.z, 1e-3);
  vec2 az = vec2(atan(-p.x, dz), atan(W - p.x, dz));
  float far = dz / max(cos(.5 * (az.x + az.y)), .05);
  vec2 el = vec2(atan(-p.y, far), atan(H - p.y, far));
  return uRoom * (slot(vec3(n.xy, -n.z), az, el) * 1.05 + .06);
}
vec3 fromTorch(vec3 world, vec3 n) {
  if (uTorch.w < .001) return vec3(0);
  float d = length(world.xy - uTorch.xy) / uTorch.z;
  return vec3(1., .93, .8) * uTorch.w * exp(-d * d * 2.2) * (.35 + .65 * max(n.z, 0.));
}
`

// Adds the light above to a standard three.js material. `before` can change colour, roughness and normal, `after` can add light.
export function lit(material: MeshStandardMaterial, key: string, { before = '', after = '' } = {}) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vec4 lit_ = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        lit_ = instanceMatrix * lit_;
      #endif
      vWorld = (modelMatrix * lit_).xyz;`,
    )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${GLSL}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nvec3 fromHinge = vWorld - vec3(uDoor.xy, 0);\n${before}`)
      // The camera never turns, so a normal in view space is also a normal in the world.
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        reflectedLight.directDiffuse += (fromRoom(vWorld, fromHinge, normal) + fromDoor(fromHinge, normal) + fromTorch(vWorld, normal)) * BRDF_Lambert(material.diffuseContribution);
        ${after}
        float level = uRows[int(clamp(ceil(-vWorld.y / ROW), 0., ${(ROWS - 1).toFixed(1)}))];
        reflectedLight.directDiffuse *= level;
        reflectedLight.directSpecular *= level;
        reflectedLight.indirectSpecular *= level;`,
      )
  }
  material.customProgramCacheKey = () => key
  return material
}
