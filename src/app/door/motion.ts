// Every moving thing of the scene is one number here. The scene sets goals and reads the numbers on each frame.
export const REST = 0.42 // the angle an old approval is left at, in radians: about 24 degrees

export type Motion = ReturnType<typeof createMotion>

export function createMotion(still: () => boolean) {
  const s = {
    angle: REST, // of the big door
    light: 0, // how bright it is behind it
    red: 0, // 1 when something can be taken through it now
    day: 0, // 0 night, 1 day
    far: 0, // 0 in front of one door, 1 the whole wall
    doors: 0, // 0 a bare wall, 1 all other doors stand in it
    beam: 0, // how bright the torch is
    pan: 1, // on phones: 0 the left end of the wall, 1 the right end
  }
  const tweens = new Map<keyof typeof s, { from: number; value: number; ms: number; t: number }>()
  const hinge = { goal: REST, speed: 0, stiff: 16, drag: 3.4, held: false }
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
  let time = 0

  return {
    s,
    to(key: keyof typeof s, value: number, ms: number) {
      if ((tweens.get(key)?.value ?? s[key]) === value) return // already there, or on its way
      if (ms && !still()) tweens.set(key, { from: s[key], value, ms, t: 0 })
      else {
        tweens.delete(key)
        s[key] = value
      }
    },
    // The door swings to an angle, passes it a little, and bumps when it meets the frame.
    swing: (goal: number, stiff = 16, drag = 3.4) => void Object.assign(hinge, { goal, stiff, drag, held: false }),
    // A hand on the door.
    hold: (goal: number) => void Object.assign(hinge, { goal, stiff: 420, drag: 34, held: true }),
    jump(angle: number) {
      s.angle = angle
      Object.assign(hinge, { goal: angle, speed: 0, held: false })
    },
    // draught: 0 to 1. An open door is never quite still while somebody is looking.
    tick(dt: number, draught: number) {
      time += dt
      for (const [key, w] of tweens) {
        w.t = Math.min(1, w.t + (dt * 1000) / w.ms)
        s[key] = w.from + (w.value - w.from) * ease(w.t)
        if (w.t === 1) tweens.delete(key)
      }
      if (still()) {
        s.angle = hinge.goal
        hinge.speed = 0
        return
      }
      const wind = hinge.held || hinge.goal < 0.05 ? 0 : draught * (0.02 * Math.sin(time * 0.9) + 0.011 * Math.sin(time * 2.3 + 1))
      const steps = Math.max(1, Math.ceil(dt / 0.006))
      for (let n = 0; n < steps; n++) {
        hinge.speed += ((hinge.goal + wind - s.angle) * hinge.stiff - hinge.speed * hinge.drag) * (dt / steps)
        s.angle += hinge.speed * (dt / steps)
        if (s.angle < 0) {
          s.angle = 0
          hinge.speed = Math.abs(hinge.speed) < 0.2 ? 0 : hinge.speed * -0.22
        }
      }
    },
    moving: () => tweens.size > 0 || Math.abs(hinge.speed) > 0.002 || Math.abs(hinge.goal - s.angle) > 0.004,
  }
}
