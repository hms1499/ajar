import { globSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const css = readFileSync('src/app/globals.css', 'utf8')
const styles = [...css.matchAll(/--text-([a-z]+): (.+);/g)]

// A visitor can set a larger font size in the browser. A size in pixels stays small then, and notes in rem grow past the text they belong to.
test('every text size follows the font size of the browser', () => {
  expect(styles.length).toBeGreaterThan(8)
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
