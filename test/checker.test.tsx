import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { ChainCard, Checker, Example, TelegramAlerts } from '../src/app/checker.tsx'
import { loadDataset } from '../src/data.ts'
import { exampleResult } from '../src/example.ts'
import type { ChainView } from '../src/view.ts'

// A named field is sent in the URL when the form is submitted before the script has loaded.
test('the wallet field has no name, so the browser cannot put the wallet in the URL', () => {
  const html = renderToStaticMarkup(<Checker hacks={[]} notChecked="" example={[]} figure={null}>{null}</Checker>)
  expect(html).toContain('<input id="wallet"')
  expect(html).not.toMatch(/<input[^>]*\sname=/)
})

test('the Telegram button carries the wallet to our bot, and is not there while no bot is set', () => {
  const wallet = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
  expect(renderToStaticMarkup(<TelegramAlerts wallet={wallet} bot="some_bot" />)).toContain(`href="https://t.me/some_bot?start=${wallet}"`)
  expect(renderToStaticMarkup(<TelegramAlerts wallet={wallet} />)).toBe('')
})

test('the page names our only bot, so a copy can be recognised', () => {
  expect(renderToStaticMarkup(<TelegramAlerts wallet="0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045" bot="some_bot" />).replaceAll('<!-- -->', '')).toContain('Our only bot is @some_bot')
})

const example = exampleResult(loadDataset())
const shown = (found: typeof example) => renderToStaticMarkup(<Example found={found} onCheck={() => {}} />).replaceAll('<!-- -->', '')

test('the example shows a token that can be taken now and one that cannot, from hacks on our list', () => {
  expect(example.map(e => [e.slug, e.symbol, e.empty])).toEqual([['pooltogether', 'USDC', false], ['butter-network', 'USDT', true]])
  const html = shown(example)
  expect(html).toContain('Example, not a real wallet')
  expect(html).toContain('This wallet is still exposed to 2 past hacks')
  expect(html).toContain('Fake copies appear after big hacks')
  expect(html).not.toMatch(/reads|Subnet 19|t\.me/) // nothing was read for it
  expect(new Set(html.match(/https:\/\/revoke\.cash[^"]*/g))).toEqual(new Set(['https://revoke.cash/']))
})

test('red is only for what can be taken now', () => {
  expect(shown(example.filter(e => !e.empty))).toMatch(/border-hot.*bg-hot-tint.*text-hot.*bg-hot/s)
  expect(shown(example.filter(e => e.empty))).not.toMatch(/-hot/)
})

test('a list without the hacks of the example has no example', () => {
  expect(exampleResult({ ...loadDataset(), incidents: [] })).toEqual([])
  const home = (found: typeof example) => renderToStaticMarkup(<Checker hacks={[]} notChecked="" example={found} figure={null}>{null}</Checker>)
  expect(home([])).not.toContain('example')
  expect(home(example)).toContain('See an example')
})

test('a chain card is red only when something there can be taken now', () => {
  const view = (...exposures: typeof example): ChainView => ({ chainId: 1, state: 'exposed', incomplete: false, reads: 1, backup: 0, exposures })
  const card = (v: ChainView) => renderToStaticMarkup(<ChainCard id={1} view={v} hacks={1} />)
  expect(card(view(...example))).toContain('text-hot')
  expect(card(view(example[1]))).not.toContain('hot')
  expect(card(view(example[1]))).toContain('1 open approval')
})
