import { globSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const steps = [...readFileSync('docs/design-system.md', 'utf8').matchAll(/^\| `(\d+)` \| (\d+)px \|/gm)]
const files = globSync('src/app/**/*.{ts,tsx}').filter(file => !file.includes('/door/')) // the place of the door comes from door/frame.ts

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
    expect(spaces(readFileSync(file, 'utf8')).filter(s => !allowed.has(s)), file).toEqual([])
  }
})

// What can be pressed stands up or goes in, and where something is put in is sunk. A shadow on a card would say that it can be pressed.
test('there are only the depths of the design system, and only in the shared files', () => {
  const css = readFileSync('src/app/globals.css', 'utf8')
  const rules = readFileSync('docs/design-system.md', 'utf8')
  const depths = [...css.matchAll(/--shadow-([a-z]+): /g)].map(m => m[1])
  expect(depths).toEqual(['lifted', 'sunken'])
  for (const depth of depths) expect(rules).toContain(`\`shadow-${depth}\``)
  for (const file of files) {
    const used = readFileSync(file, 'utf8').match(/(?<![\w-])(shadow-[\w[\]-]+|raised)(?![\w-])/g) ?? []
    const allowed = ['src/app/ui.tsx', 'src/app/styles.ts'].includes(file) ? ['shadow-lifted', 'shadow-sunken', 'raised'] : file === 'src/app/hack-list.tsx' ? ['shadow-sunken'] : []
    expect(used.filter(u => !allowed.includes(u)), file).toEqual([])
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
