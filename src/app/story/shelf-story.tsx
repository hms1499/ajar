'use client'
// The front door, and behind it one shelf that tells the story of the home page while the visitor scrolls. The words are always there. The room comes when it can be drawn.
import { type ReactNode, useEffect, useRef } from 'react'
import { Door, type Step } from '../door/door.tsx'
import { part, play, walks } from '../door/frame.ts'
import { Down } from '../icons.tsx'
import { label, linkAlone } from '../styles.ts'
import type { Room } from './room.ts'
import { clock, LEAVE, LONG, SAID, said } from './story.ts'
import './story.css'

type Props = { hero: ReactNode; message: string; buttons: string[]; bot?: string }

// Only for a system that asks for less motion. It takes that back, and the link then leads through the door.
export const Play = () => <a href="#inside" onClick={play} className={`${linkAlone} walk-play`}>Play the story<Down /></a>

export function ShelfStory({ hero, message, buttons, bot }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const room = useRef<Room>(null)
  const last = useRef<Step>(null)
  const parts: { when: string; title: string; text: string; more?: ReactNode }[] = [
    { when: 'How it started', title: 'You approve an app', text: 'Its contract may now move your USDC. This never expires.' },
    { when: 'PoolTogether Pod Hack, 15 Dec 2026', title: 'The app is hacked', text: 'Your approval still works, now for the thief. One transaction takes USDC from 55 wallets. Two weeks later, 53 were still exposed.' },
    {
      ...(bot
        ? { when: 'Free, on Telegram', title: 'Hear about the next hack', text: 'We look at your wallet every hour, and write only when something can be taken.' }
        : { when: 'Free, on this page', title: 'Ajar shows which doors are open', text: 'Which hacked contract can take what from you.' }),
      more: <p className={label}>The hack is real. The wallet is made up.</p>,
    },
    { when: 'On Revoke.cash', title: 'You revoke', text: 'This contract can no longer take your USDC.' },
    { when: 'It takes a few seconds', title: 'Is one of your doors still open?', text: 'There is nothing to connect, and nothing to sign.' },
  ]

  useEffect(() => {
    let gone = false
    const drop = () => {
      room.current?.dispose()
      room.current = null
    }
    const speak = (at: number) => {
      const walking = walks()
      const t = clock(at)
      SAID.forEach((when, i) => {
        const { come, leave } = said(t, when)
        const { style } = words.current!.children[i] as HTMLElement
        style.opacity = walking ? `${come * (1 - leave)}` : ''
        style.transform = walking ? `translateY(${(1 - come) * 28 - leave * 28}px)` : ''
      })
    }
    const tell = () => {
      const track = box.current!.closest<HTMLElement>('.walk')!
      const seen = box.current!.offsetHeight || innerHeight
      const t = Math.max(0, LONG - (track.getBoundingClientRect().bottom - seen) / seen)
      track.style.setProperty('--left', `${part(t, LONG - 0.7, LONG)}`)
      track.toggleAttribute('data-leaving', t > LONG - LEAVE && walks())
      if (room.current) room.current.tell(t)
      else speak(t)
    }
    const load = async () => {
      const { createRoom } = await import('./room.ts')
      if (gone) return
      const made = await createRoom(box.current!, {
        message, buttons, bot,
        ends: () => {
          const from = parseFloat(getComputedStyle(words.current!.closest('.walk-inside')!).paddingTop)
          const [approve, hack, phone, revoke] = SAID.map((_, i) => {
            const lines = [...words.current!.children[i].children] as HTMLElement[]
            return lines.reduce((sum, line) => sum + line.offsetHeight, from + parseFloat(getComputedStyle(words.current!.children[i]).rowGap) * (lines.length - 1))
          })
          return { shelf: Math.max(approve, hack, revoke), phone }
        },
        // Phones take a canvas away when memory is low. The words go on without it.
        onLost: () => {
          drop()
          tell()
        },
      })
      if (gone) return made.dispose()
      room.current = made
      made.onSaid(speak)
      if (last.current) made.step(last.current)
      tell()
    }
    load().catch(error => console.error('The room could not be drawn.', error))
    tell()
    addEventListener('scroll', tell, { passive: true })
    addEventListener('resize', tell)
    return () => {
      gone = true
      drop()
      removeEventListener('scroll', tell)
      removeEventListener('resize', tell)
    }
  }, [])

  return (
    <Door
      hero={hero}
      leave={LEAVE}
      line={['You just walked in.', 'So did the thief.']}
      behind={<div aria-hidden="true" className="story-room"><div ref={box} className="size-full" /></div>}
      onStep={step => {
        last.current = step
        room.current?.step(step)
      }}
    >
      <div ref={words} className="story shelf">
        {parts.map(({ when, title, text, more }) => (
          <section key={title} className="flex flex-col gap-4">
            <p className="text-soft">{when}</p>
            <h2 className="text-display">{title}</h2>
            <p className="text-heading">{text}</p>
            {more}
          </section>
        ))}
      </div>
    </Door>
  )
}
