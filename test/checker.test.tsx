import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Checker, TelegramAlerts } from '../src/app/checker.tsx'

// A named field is sent in the URL when the form is submitted before the script has loaded.
test('the wallet field has no name, so the browser cannot put the wallet in the URL', () => {
  const html = renderToStaticMarkup(<Checker hacks={[]} notChecked="" figure={null}>{null}</Checker>)
  expect(html).toContain('<input id="wallet"')
  expect(html).not.toMatch(/<input[^>]*\sname=/)
})

test('the Telegram button carries the wallet to our bot, and is not there while no bot is set', () => {
  const wallet = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
  expect(renderToStaticMarkup(<TelegramAlerts wallet={wallet} bot="some_bot" />)).toContain(`href="https://t.me/some_bot?start=${wallet}"`)
  expect(renderToStaticMarkup(<TelegramAlerts wallet={wallet} />)).toBe('')
})
