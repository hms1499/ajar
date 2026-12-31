import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { clock, COINS, HACKS, LEAVE, LONG, SAID, said, shelf, turn } from '../src/app/story/story.ts'

const css = readFileSync('src/app/story/story.css', 'utf8')
const there = (t: number) => shelf(t).gone.map((gone, i) => gone === 0 && shelf(t).fresh[i] === 0)
const all = (value: boolean) => Array.from({ length: COINS }, () => value)
const steps = (from: number, to: number) => Array.from({ length: 200 }, (_, i) => from + ((to - from) * i) / 199)

test('the shelf shows what the sentence beside it says', () => {
  const middle = (part: number) => (SAID[part][1] + SAID[part][2]) / 2
  expect(there(0), '55 wallets lost USDC').toEqual(all(false))
  expect(there(middle(1)), 'You approve an app').toEqual(all(true))
  expect(there(SAID[2][2]), 'The app is hacked').toEqual(all(false))
  expect(there(HACKS[0]), 'What you receive later…').toEqual(all(true))
  expect(there(SAID[3][2]), '…can be taken too').toEqual(all(false))
  expect(there(SAID[5][2]), 'You revoke').toEqual(all(true))
})

test('each of the latest hacks takes one coin', () => {
  expect(HACKS).toHaveLength(COINS)
  HACKS.forEach((when, i) => expect(shelf(when - 0.001).gone.filter(gone => gone > 0), `${i}`).toHaveLength(i))
})

test('after the revoke the light is out until the visitor leaves, and nothing is red', () => {
  for (const t of steps(SAID[5][1], SAID[5][2])) expect(shelf(t)).toMatchObject({ open: 0, red: 0, pressed: true })
  expect(shelf(clock(LONG)).open).toBe(1) // the way out leads through an open door
})

// A red light that goes on and off is dangerous for some people.
test('the light turns red twice, and never flashes', () => {
  const red = steps(0, clock(LONG)).map(t => shelf(t).red > 0.5)
  expect(red.filter((on, i) => on && !red[i - 1])).toHaveLength(2)
})

test('no two sentences are there at the same time', () => {
  for (const t of steps(0, clock(LONG))) expect(SAID.filter(when => { const { come, leave } = said(t, when); return come * (1 - leave) > 0 }).length, `${t}`).toBeLessThanOrEqual(1)
  for (const at of steps(0, 6)) expect(Array.from({ length: 6 }, (_, i) => turn(at - i, !i, i === 5)).filter(({ come, leave }) => come * (1 - leave) > 0).length, `${at}`).toBeLessThanOrEqual(1)
})

test('all is said before the visitor walks out, and the styles are as long as the story', () => {
  expect(SAID.at(-1)![3]).toBeLessThanOrEqual(clock(LONG - LEAVE))
  expect(css).toContain(`--story: ${Math.round(LONG * 100)}lvh;`)
})
