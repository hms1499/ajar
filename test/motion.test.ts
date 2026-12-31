import { globSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const css = readFileSync('src/app/globals.css', 'utf8')
const names = (kind: string) => [...css.matchAll(new RegExp(`--${kind}-([a-z]+): `, 'g'))].map(m => m[1])
const files = globSync('src/app/**/*.{ts,tsx}').filter(file => !file.includes('/door/')) // the door has weight, and its own times

test('every time and curve is in the design system', () => {
  const rules = readFileSync('docs/design-system.md', 'utf8')
  expect(names('transition-duration')).toEqual(['instant', 'fast', 'base'])
  expect(names('ease')).toEqual(['hover', 'move', 'enter'])
  for (const name of names('transition-duration')) expect(rules).toContain(`\`duration-${name}\``)
  for (const name of names('ease')) expect(rules).toContain(`\`ease-${name}\``)
})

test('pages use only the times and curves of the design system', () => {
  const allowed = new Set([...names('transition-duration').map(n => `duration-${n}`), ...names('ease').map(n => `ease-${n}`)])
  for (const file of files) {
    const used = readFileSync(file, 'utf8').match(/(?<![\w-])(duration|ease)-[\w[\]().,-]+|(?<![\w-])transition-all\b/g) ?? []
    expect(used.filter(u => !allowed.has(u)), file).toEqual([])
  }
})

// Without a curve and a time of ours, Tailwind gives a transition its own.
test('what moves says how long and how', () => {
  for (const file of files) {
    for (const line of readFileSync(file, 'utf8').split('\n').filter(l => /(?<![\w-])(\w+:)?transition-/.test(l))) {
      expect(line, file).toMatch(/duration-/)
      expect(line, file).toMatch(/ease-/)
    }
  }
})
