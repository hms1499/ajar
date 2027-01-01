import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { asked } from '../src/app/check/asked.ts'
import { CHAINS } from '../src/chains.ts'
import { ChainCard, Check, Exposures, TelegramAlerts, Unread } from '../src/app/checker.tsx'
import { WalletForm } from '../src/app/wallet-form.tsx'
import { loadDataset } from '../src/data.ts'
import { exampleResult } from '../src/example.ts'
import type { ChainView } from '../src/view.ts'

// A named field is sent in the URL when the form is submitted before the script has loaded.
test('the wallet field has no name, so the browser cannot put the wallet in the URL', () => {
  const html = renderToStaticMarkup(<WalletForm />)
  expect(html).toContain('<input id="wallet"')
  expect(html).not.toMatch(/<input[^>]*\sname=/)
})

// React keeps such a press and runs it later, but only for a form whose action is a function.
test('a press on Check before the script has loaded is kept, and does not reload the page', () => {
  expect(renderToStaticMarkup(<WalletForm />)).toMatch(/<form[^>]*action="javascript:throw/)
})

// What stands after # never leaves the browser, so it can say which wallet a result is for.
test('the address of a result says which wallet it is for, and anything else is not checked', () => {
  const wallet = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
  expect(asked(`#${wallet}`)).toBe(wallet)
  expect(asked(`#${wallet.toLowerCase()}`)).toBe(wallet)
  expect(asked('#example')).toBe('example')
  expect(asked('')).toBeNull()
  expect(asked('#')).toBeNull()
  expect(asked('#nonsense')).toBe('invalid')
  expect(asked(`#${wallet.replace('d8dA', 'D8da')}`)).toBe('invalid') // the checksum finds the typo
})

test('the field has a name for screen readers, and names the chains we read', () => {
  const html = renderToStaticMarkup(<WalletForm />)
  expect(html).toContain('<label for="wallet" class="sr-only">Wallet address or ENS name</label>')
  for (const { name } of Object.values(CHAINS)) expect(html).toContain(`alt="${name}"`)
})

test('an address that is no wallet gets the field and the reason', () => {
  expect(renderToStaticMarkup(<WalletForm again invalid />)).toMatch(/aria-invalid="true".*role="alert".*not a wallet address/s)
  expect(renderToStaticMarkup(<WalletForm />)).not.toContain('role="alert"')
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
type Panel = Parameters<typeof Exposures>[0]
const shown = (o: Partial<Panel> = {}) => renderToStaticMarkup(<Exposures found={example.slice(0, 1)} {...o} />).replaceAll('<!-- -->', '')

test('the example has a token that can be taken now and one that cannot, from hacks on our list', () => {
  expect(example.map(e => [e.slug, e.symbol, e.empty])).toEqual([['pooltogether', 'USDC', false], ['butter-network', 'USDT', true]])
})

test('the example opens nothing and says so, and still warns about fake pages', () => {
  const html = shown({ example: true })
  expect(html).toContain('This is an example, so nothing opens')
  expect(html).toContain('Fake copies appear after big hacks')
  expect(html).not.toMatch(/href="https:\/\/revoke\.cash|reads|Subnet 19/) // nothing was read for it
  expect(html).toMatch(/<button[^>]*>Revoke/)
})

test('for a real wallet, Revoke opens Revoke.cash in a new tab, next to the warning about fake pages', () => {
  const revokeUrl = 'https://revoke.cash/address/0x1?chainId=1&spenderSearch=0x2'
  const html = shown({ found: [{ ...example[0], revokeUrl }] })
  expect(html).toMatch(/<a [^>]*href="https:\/\/revoke\.cash\/address\/0x1\?chainId=1&amp;spenderSearch=0x2" target="_blank" rel="noopener noreferrer"[^>]*>Revoke/)
  expect(html).toContain('Fake copies appear after big hacks')
  expect(html).toContain(`>${example[0].contract}</a>`) // the whole address, to compare
  expect(html).not.toContain('This is an example')
})

test('red is only for what can be taken now', () => {
  expect(shown()).toMatch(/border-hot.*text-hot.*bg-hot/s)
  expect(shown({ found: example.slice(1) })).not.toMatch(/-hot/)
})

test('the warning about fake pages stands once, before the first Revoke button', () => {
  const html = shown({ found: example })
  expect(html.match(/Fake copies appear/g)).toHaveLength(1)
  expect(html.indexOf('Fake copies appear')).toBeLessThan(html.search(/<a [^>]*href="https:\/\/revoke\.cash/))
})

test('after a visit to Revoke.cash the page says what it knows, and never that a failed read is good news', () => {
  expect(shown({ again: { 1: 'reading' } })).toContain('Reading Ethereum again')
  expect(shown({ again: { 1: 'open' } })).toContain('Still open on Ethereum')
  expect(shown({ again: { 1: 'failed' } })).toContain('We could not read Ethereum just now')
  expect(shown({ again: { 56: 'open' } })).not.toContain('Still open') // another chain
})

const notice = (...chains: Partial<ChainView>[]) =>
  renderToStaticMarkup(<Unread chains={chains.map(c => ({ chainId: 10, state: 'unknown', incomplete: true, reads: 0, backup: 0, exposures: [], ...c }) as ChainView)} enter={0} onRetry={() => {}} />).replaceAll('<!-- -->', '')

test('what could not be read is never an all-clear, also on a chain where something was found', () => {
  expect(notice({})).toContain('Optimism did not answer, so we do not know if this wallet is exposed there.')
  expect(notice({ limited: true })).toContain('Your network asked for too many checks in the last minute, so we did not read Optimism.')
  const partly = notice({ state: 'exposed' })
  expect(partly).toContain('This is not an all-clear')
  expect(partly).toContain('Optimism could not be read completely, so more approvals may be open there.')
  expect(partly).not.toContain('did not answer')
  expect(partly).toContain('Check Optimism again')
  const both = notice({ state: 'exposed' }, { chainId: 137 })
  expect(both).toContain('Polygon did not answer')
  expect(both).toContain('Optimism could not be read completely')
  expect(both).toContain('Check 2 chains again')
})

// The page comes from the server before it knows the wallet. A footer in the window would be pushed away by the result.
test('the footer starts under the window, so the result does not move it', () => {
  expect(renderToStaticMarkup(<Check hacks={[]} covers="" notChecked="" example={[]} />)).toMatch(/<main class="[^"]*\bmin-h-svh\b/)
})

test('a list without the hacks of the example has no example', () => {
  expect(exampleResult({ ...loadDataset(), incidents: [] })).toEqual([])
  expect(renderToStaticMarkup(<WalletForm />)).not.toContain('example')
  expect(renderToStaticMarkup(<WalletForm example />)).toContain('href="/check#example"')
})

test('a chain card is red only when something there can be taken now', () => {
  const view = (...exposures: typeof example): ChainView => ({ chainId: 1, state: 'exposed', incomplete: false, reads: 1, backup: 0, exposures })
  const card = (v: ChainView) => renderToStaticMarkup(<ChainCard id={1} view={v} hacks={1} />)
  expect(card(view(...example))).toContain('text-hot')
  expect(card(view(example[1]))).not.toContain('hot')
  expect(card(view(example[1]))).toContain('1 open approval')
  expect(card(view())).toContain('1 hacks checked') // not "1 open approval, 1 hacks", which reads as if all of them had it
  expect(card({ ...view(), state: 'unknown' })).toContain('1 hacks not checked')
  expect(card({ ...view(...example), incomplete: true })).toContain('Partly checked')
  expect(card(view())).not.toContain('animate-slide') // the bar says that we are reading, and nothing else
  expect(renderToStaticMarkup(<ChainCard id={1} hacks={1} />)).toContain('animate-slide')
})
