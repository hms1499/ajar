import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Checker } from '../src/app/checker.tsx'

// A named field is sent in the URL when the form is submitted before the script has loaded.
test('the wallet field has no name, so the browser cannot put the wallet in the URL', () => {
  const html = renderToStaticMarkup(<Checker hacks={[]} notChecked="" figure={null}>{null}</Checker>)
  expect(html).toContain('<input id="wallet"')
  expect(html).not.toMatch(/<input[^>]*\sname=/)
})
