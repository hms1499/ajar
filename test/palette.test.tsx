import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Palette, results } from '../src/app/palette.tsx'

const PAGES = [{ name: 'Hacks', href: '/hacks' }, { name: 'Alerts', note: 'On Telegram', href: '/alerts' }]
const HACKS = [{ name: 'Velo Protocol Hack', note: '26 Dec 2026', href: '/hacks/velo-protocol' }, { name: 'Lien Finance Hack', note: '24 Jul 2026', href: '/hacks/lien-finance' }]
const names = (text: string) => results(PAGES, HACKS, text).map(([group, items]) => [group, items.map(i => i.name)])

test('before anything is typed, everything is there', () => {
  expect(names('')).toEqual([['Pages', ['Hacks', 'Alerts']], ['Settings', ['Switch theme']], ['Hacks', ['Velo Protocol Hack', 'Lien Finance Hack']]])
})

test('every word has to be in the name or in the note, in any order', () => {
  expect(names(' protocol VELO ')).toEqual([['Hacks', ['Velo Protocol Hack']]])
  expect(names('jul 2026')).toEqual([['Hacks', ['Lien Finance Hack']]])
  expect(names('telegram')).toEqual([['Pages', ['Alerts']]])
  expect(names('dark')).toEqual([['Settings', ['Switch theme']]])
  expect(names('velo finance')).toEqual([])
})

// The wallet stands after #, so the browser never sends it to a server.
// It can also be the address of a contract, so the list of hacks comes second.
test('a pasted address leads to its check, and to the list of hacks', () => {
  expect(results(PAGES, HACKS, ' 0xd8da6bf26964af9d7eed9e03e53415d37aa96045 ')).toEqual([
    ['Wallet', [{ name: 'Check this wallet', note: '0xd8dA…6045', href: '/check#0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045' }]],
    ['Hacks', [{ name: 'Look for this contract', note: '0xd8dA…6045', href: '/hacks#find=0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045' }]],
  ])
  expect(names('0xd8da6bf26964af9d7eed9e03e53415d37aa9604')).toEqual([])
})

test('the button says what it opens, and with which keys', () => {
  const html = renderToStaticMarkup(<Palette pages={PAGES} hacks={HACKS} />)
  expect(html).toMatch(/<button[^>]*aria-label="Search"/)
  expect(html).toContain('aria-keyshortcuts="Meta+K Control+K"')
  expect(html).not.toContain('/hacks/velo-protocol') // the list is made when it is opened, so no page carries it twice
})
