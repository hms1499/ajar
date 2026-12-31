'use client'
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'
import { Down } from '../icons.tsx'
import { link, linkAlone, page } from '../styles.ts'
import { closingHeight, type Frame, framing, H, look, part, type Place, W, WALK, WIDE } from './frame.ts'
import type { DoorScene, Hooks } from './scene.ts'

type Named = { slug: string; name: string }

// three.js comes after the text, and only when it is wanted.
function useScene(place: Place, wanted: boolean, hooks: Hooks = {}) {
  const box = useRef<HTMLDivElement>(null)
  const scene = useRef<DoorScene>(null)
  const [frame, setFrame] = useState<Frame | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'none'>('loading')

  useEffect(() => {
    if (!wanted) return
    let gone = false
    const drop = () => {
      scene.current?.dispose()
      scene.current = null
    }
    const load = async () => {
      const { createScene } = await import('./scene.ts')
      if (gone) return
      const made = await createScene(box.current!, place, {
        ...hooks,
        onFrame: setFrame,
        onLost: () => {
          drop()
          setState('none')
        },
      })
      if (gone) return made.dispose()
      scene.current = made
      setState('ready')
    }
    load().catch(error => {
      console.error('The door could not be drawn.', error)
      if (!gone) setState('none')
    })
    return () => {
      gone = true
      drop()
    }
  }, [wanted])
  return { box, scene, frame, state }
}

const fade = 'opacity-0 transition-opacity duration-700 group-data-[state=ready]/door:opacity-100'
const FADE = 700 // milliseconds, the same

// Where the visitor is on the way in, and what the camera of the door sees there.
export type Step = { walk: number; now: ReturnType<typeof look>; w: number; h: number; seen: number }

// The first screen of the home page: a wall with the front door in it, and hero standing on it. Scrolling opens the door and leads through it.
// Inside, line is said in two beats, and then children takes its place: the words of the story (story/shelf-story.tsx).
// behind: what stands behind the wall. It moves with the same camera, which onStep tells it with each picture.
// leave: over how many heights of the window the visitor walks back out at the end. Then the first screen is there again.
// The layout is `walk` in globals.css.
// A picture of the door and all words are there from the start. The 3D door comes in over the picture, and only then can it be pushed.
export function Door({ hack, hero, line, children, behind, onStep, leave = 0 }: { hack?: Named; hero: ReactNode; line: readonly [string, string]; children: ReactNode; behind?: ReactNode; onStep?: (step: Step) => void; leave?: number }) {
  const track = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const wall = useRef<HTMLDivElement>(null)
  const picture = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const inside = useRef<HTMLDivElement>(null)
  const said = useRef<HTMLParagraphElement>(null)
  const first = useRef<HTMLDivElement>(null)
  const leaving = useRef(false)
  const covered = useRef(false) // the 3D door stands over the picture, which would show through its opening

  const seen = () => Math.min(stage.current!.offsetHeight, inside.current!.offsetHeight)
  // Moves the text along with the camera. The scene calls this with each picture it draws. Without a scene, scrolling does.
  // walk goes from 0 to 1 on the way through the door, and on to 2 while the line is said and the first section comes.
  const onWalk = (walk: number, pointer = { x: 0, y: 0 }) => {
    const [front, back] = [words.current!.style, inside.current!.style]
    if (!matchMedia(WALK).matches) {
      for (const box of [front, back, wall.current!.style]) box.cssText = ''
      picture.current!.style.cssText = covered.current ? 'opacity: 0' : ''
      first.current!.style.cssText = ''
      return
    }
    const { offsetWidth: w, offsetHeight: h } = wall.current!
    const frame = framing(w, h, 'home', matchMedia(WIDE).matches, seen())
    const now = look(walk, frame, w, h, pointer)
    const { go, x, y, scale, room } = now
    onStep?.({ walk, now, w, h, seen: seen() })
    for (const { current } of [words, picture]) {
      current!.style.transformOrigin = `${frame.x}px ${frame.y}px`
      current!.style.transform = walk ? `translate(${x - frame.x}px, ${y - frame.y}px) scale(${scale / frame.scale})` : ''
    }
    front.opacity = `${1 - part(walk, 0.08, 0.24)}` // gone before the edge of the window cuts it
    front.zIndex = walk < 0.24 ? '' : '-1' // out of the way of the mouse, but not of the keyboard
    picture.current!.style.opacity = covered.current ? '0' : `${1 - part(go, 0.4, 0.75)}`
    wall.current!.style.opacity = `${1 - part(go, 0.62, 0.9)}` // by now the opening is wider than the window
    back.transform = go === 1 ? '' : `translate(${room.x - w / 2}px, ${room.y - frame.middle}px) scale(${room.scale})`
    const show = ({ style }: HTMLElement, visible: number, below: number) => {
      style.opacity = `${visible}`
      style.transform = `translateY(${below}px)`
    }
    const [second, away, come] = [part(walk, 1.03, 1.2), part(walk, 1.38, 1.58), part(walk, 1.55, 1.78)] // the last two would meet on a phone
    show(said.current!.lastElementChild as HTMLElement, second, (1 - second) * 16)
    show(said.current!, 1 - away, -away * 0.24 * h)
    show(first.current!, come, (1 - come) * 0.26 * h)
  }

  const { box, scene, frame, state } = useScene('home', true, { onWalk, seen })
  const [tried, setTried] = useState(false)
  const push = () => {
    setTried(true)
    scene.current?.push()
  }

  useEffect(() => {
    const walked = () => {
      if (!matchMedia(WALK).matches) return 0
      const back = leave && 1 - (track.current!.getBoundingClientRect().bottom - seen()) / (leave * seen())
      leaving.current = back > 0
      if (back > 0) return Math.max(0, 1 - back)
      const before = stage.current!.offsetHeight - seen() // a wall that is higher than the window moves up first
      const gone = -track.current!.getBoundingClientRect().top - before
      const way = 2 * seen() // --way in globals.css
      const stay = 1.2 * seen() // --stay in globals.css
      return Math.min(1, Math.max(0, gone / way)) + Math.max(0, (gone - way) / stay) // over 2: the page goes on
    }
    const go = () => {
      const was = leaving.current
      const at = walked()
      // Inside, 1 and 2 are the same place. The way out starts at 1, and not with the first words again.
      if (scene.current) scene.current.walk(at, (leaving.current && !was) || undefined)
      else onWalk(at)
    }
    if (scene.current) scene.current.walk(walked(), true)
    onWalk(walked())
    const timer = setTimeout(() => {
      covered.current = state === 'ready'
      if (covered.current) picture.current!.style.opacity = '0'
    }, FADE)
    addEventListener('scroll', go, { passive: true })
    addEventListener('resize', go)
    return () => {
      clearTimeout(timer)
      removeEventListener('scroll', go)
      removeEventListener('resize', go)
    }
  }, [state])

  return (
    <div ref={track} data-state={state} className="walk group/door">
      <span id="check" tabIndex={-1} className="absolute top-0" />
      <span id="inside" tabIndex={-1} className="walk-end" />
      <div ref={stage} className="walk-stage">
        {behind}
        <div ref={wall} aria-hidden="true" className="walk-wall z-1">
          <div ref={picture} className="wall-back absolute inset-0"><div className="wall-picture" /></div>
          <div ref={box} className={`absolute inset-0 ${fade}`} />
        </div>
        {/* Text on the wall. It lets the mouse through to the door beside it. */}
        <div ref={words} onFocus={() => words.current!.style.zIndex && scrollTo(0, 0)} className="walk-wall pointer-events-none z-2">
          <div className={`${page} relative flex h-full flex-col gap-6 pt-24 pb-[calc(var(--floor)+44px)] *:pointer-events-auto lg:pt-[clamp(104px,17svh,168px)] lg:*:max-w-[min(620px,52vw)]`}>
            {hero}
            <a href="#inside" className={`${linkAlone} walk-cue mt-auto self-start`}>Go in and see what happened<Down /></a>
          </div>
          {state === 'ready' && frame && <Grip frame={frame} scene={scene.current!} push={push} tried={() => setTried(true)} />}
          {hack && <Label hack={hack} tried={tried} push={push} ready={state === 'ready'} />}
        </div>
        <div ref={inside} className="walk-inside">
          <p ref={said} className="walk-line text-display">{line[0]} <span>{line[1]}</span></p>
          <div ref={first} className={page}>{children}</div>
        </div>
      </div>
    </div>
  )
}

// On phones the words stand before the door, on wide screens beside it, like the label of a picture.
const Label = ({ hack, tried, push, ready }: { hack: Named; tried: boolean; push: () => void; ready: boolean }) => (
  <div className="pointer-events-auto absolute right-[calc(30%+var(--door)*0.2714+14px)] bottom-[calc(var(--floor)+16px)] left-5 text-sm text-soft sm:left-6 lg:right-[max(24px,50%-640px)] lg:bottom-[calc(var(--floor)+138px)] lg:left-[calc(var(--foot)+var(--door)*0.295)] lg:max-w-[200px]">
    <h2><a href={`/hacks/${hack.slug}`} className={`${link} flex min-h-11 items-end`}>{hack.name}</a></h2>
    <p aria-live="polite" className="mt-1 mb-1.5 lg:min-h-[5.72em]">
      {tried ? 'It does not stay shut. An old approval stays open until you revoke it.' : 'An old approval is like this door. It stays open, even after the contract behind it is hacked.'}
    </p>
    <button type="button" onClick={push} className={`${link} flex min-h-11 cursor-pointer items-start text-left ${ready ? '' : 'invisible'}`}>{tried ? 'Try again' : 'Try to close this door'}</button>
  </div>
)

const LOOK = 1000 // milliseconds to see that the door was open

// The wall that comes in after a revoke, with a door that shuts. now: something could still be taken through it.
// On wide screens it stands behind the text, on phones below it. Without WebGL, or when the scene is not ready yet,
// nothing comes. The text says it all, and never waits.
export function ClosingDoor({ load, closed, children }: { load: boolean; closed: { now: boolean } | null; children: ReactNode }) {
  const { box, scene, state } = useScene('closing', load)
  const text = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0) // 0: no wall
  useEffect(() => {
    if (!closed || !scene.current) return setHeight(0)
    scene.current.meet(closed.now)
    setHeight(closingHeight(text.current!.offsetHeight))
    const timer = setTimeout(() => scene.current?.shut(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : LOOK)
    return () => clearTimeout(timer)
  }, [closed])
  return (
    <div data-shown={height > 0 && state === 'ready'} className="closing" style={{ '--tall': `${height || 460}px` } as CSSProperties}>
      <div ref={text} className="relative z-10">{children}</div>
      <div aria-hidden="true" data-state={state} className="closing-wall group/door">
        <div ref={box} className={`wall-edges h-80 lg:h-(--tall) ${fade}`} />
      </div>
    </div>
  )
}

// The door of the home page. It can be pushed shut with the mouse, a finger or a key, and never stays shut.
function Grip({ frame, scene, push, tried }: { frame: Frame; scene: DoorScene; push: () => void; tried: () => void }) {
  const grip = useRef<{ x: number; angle: number; moved: boolean }>(null)
  const { x, y, scale } = frame
  const door = { left: x - (W / 2) * scale, top: y - H * scale, width: W * scale, height: H * scale }
  const release = () => {
    if (grip.current?.moved) {
      tried()
      scene.letGo()
    }
    grip.current = null
  }
  return (
    <button
      type="button"
      aria-label="A door left ajar. Try to close it"
      className="pointer-events-auto absolute cursor-grab touch-pan-y rounded-sm active:cursor-grabbing"
      style={door}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId)
        grip.current = { x: e.clientX, angle: scene.angle(), moved: false }
      }}
      onPointerMove={e => {
        const hand = grip.current
        if (!hand) return
        const dx = e.clientX - hand.x
        hand.moved ||= Math.abs(dx) > 4
        if (hand.moved) scene.hold(hand.angle - (dx / door.width) * 1.7)
      }}
      onPointerUp={e => {
        if (grip.current && !grip.current.moved) push()
        release()
        e.preventDefault()
      }}
      onPointerCancel={release}
      onClick={e => e.detail === 0 && push()} // a key or a screen reader. A finger or the mouse was handled above
    />
  )
}
