import { globSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const steps = [...readFileSync('docs/design-system.md', 'utf8').matchAll(/^\| `(\d+)` \| (\d+)px \|/gm)]
const files = globSync('src/app/**/*.{ts,tsx}').filter(file => !file.includes('/door/')) // the place of the door comes from door/frame.ts
const HOME = ['[73px]', '[clamp(104px,17svh,168px)]'] // the header, and the first screen that moves with the window

const spaces = (code: string) => [...code.matchAll(/(?<![\w-])-?(?:[pm][xytrblse]?|gap(?:-[xy])?|space-[xy])-(\[[^\]]+\]|\d[\d.]*|px\b)/g)].map(m => m[1])

test('the scale in the design system is the one that Tailwind draws', () => {
  expect(steps.length).toBeGreaterThan(5)
  for (const [, step, size] of steps) expect(Number(size)).toBe(Number(step) * 4)
})

test('a value beside the scale is found', () => {
  expect(spaces('gap-3.5 sm:px-6 -mt-[65px] lg:gap-x-14 *:mb-1.5 p-px space-y-7')).toEqual(['3.5', '6', '[65px]', '14', '1.5', 'px', '7'])
  expect(spaces('min-h-11 top-3 stop-3 wrap-4 translate-y-px')).toEqual([])
})

test('pages use only the spaces of the design system', () => {
  const allowed = new Set([...steps.map(s => s[1]), '0'])
  for (const file of files) {
    const extra = file === 'src/app/page.tsx' ? HOME : []
    expect(spaces(readFileSync(file, 'utf8')).filter(s => !allowed.has(s) && !extra.includes(s)), file).toEqual([])
  }
})

test('panels, buttons and fields come from the shared files, and corners from the design system', () => {
  for (const file of files) {
    const corners = readFileSync(file, 'utf8').match(/(?<![\w-])rounded(-[\w[\]().%]+)*/g) ?? []
    const shared = ['src/app/ui.tsx', 'src/app/styles.ts'].includes(file)
    const allowed = ['rounded-sm', 'rounded-full', ...(shared ? ['rounded-lg', 'rounded-xl'] : [])]
    expect(corners.filter(c => !allowed.includes(c)), file).toEqual([])
  }
})
