import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { clock, COINS, LEAVE, LONG, SAID, said, shelf } from '../src/app/story/story.ts'

const css = readFileSync('src/app/story/story.css', 'utf8')
const there = (t: number) => shelf(t).gone.map((gone, i) => gone === 0 && shelf(t).fresh[i] === 0)
const all = (value: boolean) => Array.from({ length: COINS }, () => value)
const steps = (from: number, to: number) => Array.from({ length: 200 }, (_, i) => from + ((to - from) * i) / 199)

test('the shelf shows what the sentence beside it says', () => {
  expect(there(0), 'You approve an app').toEqual(all(true))
  expect(there(SAID[0][2]), 'You approve an app').toEqual(all(true))
  expect(there(SAID[1][2]), 'The app is hacked').toEqual(all(false))
  expect(there((SAID[2][1] + SAID[2][2]) / 2), 'Hear about the next hack').toEqual(all(true)) // the phone says that the wallet holds something again
  expect(there(SAID[3][2]), 'You revoke').toEqual(all(true))
})

test('the coins are taken once, and only while the light is red', () => {
  const seen = steps(0, clock(LONG)).map(shelf)
  const empty = seen.map(({ gone, fresh }) => gone.every((g, i) => g === 1 || fresh[i] === 1))
  expect(empty.filter((on, i) => on && !empty[i - 1])).toHaveLength(1)
  for (const { gone, red } of seen) if (gone.some(g => g > 0)) expect(red).toBeGreaterThan(0.9)
})

test('after the revoke the light is out until the visitor leaves, and nothing is red', () => {
  for (const t of steps(SAID[3][1], SAID[3][2])) expect(shelf(t)).toMatchObject({ open: 0, red: 0, pressed: true })
  expect(shelf(clock(LONG)).open).toBe(1) // the way out leads through an open door
})

// A red light that goes on and off is dangerous for some people.
test('the light turns red once, and never flashes', () => {
  const red = steps(0, clock(LONG)).map(t => shelf(t).red > 0.5)
  expect(red.filter((on, i) => on && !red[i - 1])).toHaveLength(1)
})

test('no two sentences are there at the same time', () => {
  for (const t of steps(0, clock(LONG))) expect(SAID.filter(when => { const { come, leave } = said(t, when); return come * (1 - leave) > 0 }).length, `${t}`).toBeLessThanOrEqual(1)
})

// Nobody scrolls through a part of the story that says nothing.
test('a sentence comes as soon as the one before it is gone', () => {
  SAID.slice(1).forEach(([come], i) => expect(come, `${i}`).toBe(SAID[i][3]))
})

test('all is said before the visitor walks out, and the styles are as long as the story', () => {
  expect(SAID.at(-1)![3]).toBeLessThanOrEqual(clock(LONG - LEAVE))
  expect(css).toContain(`--story: ${Math.round(LONG * 100)}lvh;`)
})
