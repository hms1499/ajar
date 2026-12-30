'use client'
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'
import { link } from '../styles.ts'
import { closingHeight, type Frame, H, type Place, W } from './frame.ts'
import type { DoorScene } from './scene.ts'

type Named = { slug: string; name: string }

// three.js comes after the text, and only when it is wanted.
function useScene(place: Place, wanted: boolean) {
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

// The wall behind the home page, with the front door in it. On wide screens the text stands on it, on phones it comes after the headline.
// It repeats in a picture what the page says in words, so screen readers skip it, except for the door that can be pushed.
export function Door({ hack }: { hack?: Named }) {
  const { box, scene, frame, state } = useScene('home', true)
  return (
    <div data-state={state} className="group/door relative row-start-2 h-(--wall) overflow-hidden lg:row-span-2 lg:row-start-1">
      <div ref={box} aria-hidden="true" className={`wall-edges absolute inset-0 ${fade}`} />
      {state === 'none' && (
        <div aria-hidden="true" className="wall-edges absolute inset-0">
          <img src="/door/day.webp" alt="" className="size-full object-cover object-[74%_100%] dark:hidden" />
          <img src="/door/night.webp" alt="" className="hidden size-full object-cover object-[74%_100%] dark:block" />
        </div>
      )}
      {state === 'ready' && frame && hack && <Grip hack={hack} frame={frame} scene={scene.current!} />}
    </div>
  )
}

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
function Grip({ hack, frame, scene }: { hack: Named; frame: Frame; scene: DoorScene }) {
  const grip = useRef<{ x: number; angle: number; moved: boolean }>(null)
  const [tried, setTried] = useState(false)
  const { x, y, scale } = frame
  const door = { left: x - (W / 2) * scale, top: y - H * scale, width: W * scale, height: H * scale }
  const beside = door.left + door.width + 0.17 * scale
  const push = () => {
    setTried(true)
    scene.push()
  }
  const release = () => {
    if (grip.current?.moved) {
      setTried(true)
      scene.letGo()
    }
    grip.current = null
  }
  return (
    <>
      <button
        type="button"
        aria-label="A door left ajar. Try to close it"
        className="absolute cursor-grab touch-pan-y rounded-xs active:cursor-grabbing"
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
        onKeyDown={e => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          push()
        }}
      />
      <div
        className="absolute bottom-[calc(var(--floor)+28px)] left-(--edge) w-(--before) text-sm leading-normal text-soft lg:bottom-[calc(var(--floor)+150px)] lg:left-(--beside) lg:w-(--after)"
        style={{
          '--floor': `${frame.floor}px`,
          '--edge': `${frame.left}px`, // on phones it stands before the door
          '--before': `${door.left - 0.12 * scale - frame.left - 14}px`,
          '--beside': `${beside}px`, // on wide screens beside it, like the label of a picture
          '--after': `${Math.min(200, frame.right - beside)}px`,
        } as CSSProperties}
      >
        <h2 className="font-semibold text-ink"><a href={`/hacks/${hack.slug}`} className="underline-offset-4 hover:underline">{hack.name}</a></h2>
        <p aria-live="polite" className="mt-1 mb-1.5 lg:min-h-[7.5em]">
          {/* Counted with `npm run demo` on 30 December 2026. */}
          {tried
            ? 'It does not stay shut. An old approval stays open until you revoke it.'
            : hack.slug === 'pooltogether'
              ? 'On 15 Dec 2026, one transaction took USDC from 55 wallets. Two weeks later, 53 of them still approved a hacked contract.'
              : 'Old approvals to its contracts stay open until they are revoked.'}
        </p>
        <button type="button" onClick={push} className={`${link} min-h-8 cursor-pointer text-left font-medium`}>{tried ? 'Try again' : 'Try to close this door'}</button>
      </div>
    </>
  )
}
