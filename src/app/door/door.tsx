'use client'
import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { CHAIN_IDS } from '../../chains.ts'
import { ChainLogo } from '../logos.tsx'
import type { HackMark } from '../matrix.tsx'
import { link } from '../styles.ts'
import { type Frame, H, ROW, W } from './frame.ts'
import { homeCell, type Look, wallOf } from './look.ts'
import type { DoorScene } from './scene.ts'

// The wall behind the page, with the door in it. On wide screens the text stands on it, on phones it comes after the headline.
// It repeats in a picture what the page says in words, so screen readers skip it, except for the door that can be pushed.
export function Door({ hacks, look = { act: 'home', focus: homeCell(hacks) ?? { col: 0, row: 0 }, open: [], dark: [] } }: { hacks: HackMark[]; look?: Look }) {
  const box = useRef<HTMLDivElement>(null)
  const scene = useRef<DoorScene>(null)
  const latest = useRef(look)
  const [frame, setFrame] = useState<Frame | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'none'>('loading')

  useEffect(() => {
    let gone = false
    const drop = () => {
      scene.current?.dispose()
      scene.current = null
    }
    const load = async () => {
      const { createScene } = await import('./scene.ts') // three.js, after the text
      if (gone) return
      const made = await createScene(box.current!, wallOf(hacks), latest.current.focus, {
        onFrame: setFrame,
        onLost: () => {
          drop()
          setState('none')
        },
      })
      if (gone) return made.dispose()
      scene.current = made
      if (latest.current.act !== 'home') void made.show(latest.current)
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
  }, [])

  const key = JSON.stringify(look)
  useEffect(() => {
    if (latest.current === look) return
    latest.current = look
    void scene.current?.show(look)
  }, [key])

  const home = look.act === 'home'
  const wall = look.act === 'checking' || look.act === 'wall'
  return (
    // The outer box is as tall as the text on the wall. Without it the door would stick to the window down to the end of the page.
    <div className="row-start-2 lg:row-span-2 lg:row-start-1">
      <div data-state={state} className="group/door relative h-(--wall) overflow-hidden lg:sticky lg:top-0">
        <div ref={box} aria-hidden="true" className="wall-edges absolute inset-0 opacity-0 transition-opacity duration-700 group-data-[state=ready]/door:opacity-100" />
        {state === 'none' && home && (
          <div aria-hidden="true" className="wall-edges absolute inset-0">
            <img src="/door/day.webp" alt="" className="size-full object-cover object-[74%_100%] dark:hidden" />
            <img src="/door/night.webp" alt="" className="hidden size-full object-cover object-[74%_100%] dark:block" />
          </div>
        )}
        {state === 'ready' && frame && home && <HomeDoor hacks={hacks} look={look} frame={frame} scene={scene.current!} />}
        {state === 'ready' && frame && (
          <ul aria-hidden="true" className={`pointer-events-none transition-opacity ${wall ? 'opacity-100 delay-700 duration-500' : 'opacity-0 duration-200'}`}>
            {CHAIN_IDS.map((id, row) => (
              <li key={id} className="absolute flex -translate-y-1/2 items-center gap-2.5" style={{ left: frame.left, top: frame.far.y + (row * ROW - H / 2) * frame.far.scale }}>
                <ChainLogo id={id} size={18} />
                {look.dark.includes(row) && <span className="rounded-sm border border-dashed border-ink bg-warn-tint px-2 font-mono text-xs leading-5">Could not check</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

// The door of the home page. It can be pushed shut with the mouse, a finger or a key, and never stays shut.
function HomeDoor({ hacks, look, frame, scene }: { hacks: HackMark[]; look: Look; frame: Frame; scene: DoorScene }) {
  const grip = useRef<{ x: number; angle: number; moved: boolean }>(null)
  const [tried, setTried] = useState(false)
  const hack = hacks[hacks.length - 1 - look.focus.col]
  if (!hack) return null
  const { x, y, scale } = frame.near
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
