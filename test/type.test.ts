import { globSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const css = readFileSync('src/app/globals.css', 'utf8')
const styles = [...css.matchAll(/--text-([a-z]+): (.+);/g)]

// A visitor can set a larger font size in the browser. A size in pixels stays small then, and notes in rem grow past the text they belong to.
test('every text size follows the font size of the browser', () => {
  expect(styles.length).toBeGreaterThan(5)
  for (const [, name, size] of styles) expect(size, name).toMatch(/rem/)
  for (const [, name, size] of styles) expect(size, name).not.toMatch(/px/)
})

test('every text style is in the design system, and pages use nothing else', () => {
  const rules = readFileSync('docs/design-system.md', 'utf8')
  for (const [, name] of styles) expect(rules).toContain(`\`text-${name}\``)
  for (const file of globSync('src/app/**/*.{ts,tsx}')) {
    expect(readFileSync(file, 'utf8').match(/\b(text-\[[\d.]+(px|r?em)\]|leading-[\w[]+|tracking-[\w[]+|font-(semibold|bold)|max-w-\[\d+ch\])/g), file).toBeNull()
  }
})

// What does the same job has the same size on every page.
test('the largest style is only on the wall of the home page, and a quiet sentence is a small one', () => {
  const wall = ['src/app/page.tsx', 'src/app/door/door.tsx', 'src/app/story/shelf-story.tsx']
  for (const file of globSync('src/app/**/*.tsx')) {
    const code = readFileSync(file, 'utf8')
    if (!wall.includes(file)) expect(code, file).not.toContain('text-display')
    expect([...code.matchAll(/<p className="([^"]*\btext-quiet\b[^"]*)"/g)].map(m => m[1]).filter(look => !look.includes('text-sm')), file).toEqual([])
  }
})

test('a heading of the same level has the same size on every page', () => {
  const sizes: Record<string, RegExp> = { h1: /text-(title|display)/, h2: /text-(title|heading|display)/, h3: /text-amount/ }
  for (const file of globSync('src/app/**/*.tsx').filter(f => f !== 'src/app/layout.tsx')) { // the footer is small, with its headings
    for (const [tag, level] of readFileSync(file, 'utf8').matchAll(/<(h[123])\b[^>]*>/g)) expect(tag, file).toMatch(sizes[level])
  }
})
