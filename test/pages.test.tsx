import { renderToStaticMarkup } from 'react-dom/server'
import type { Address } from 'viem'
import { afterEach, expect, test, vi } from 'vitest'
import config from '../next.config.ts'
import { alert } from '../src/alerts/messages.ts'
import { loadDataset } from '../src/data.ts'
import { exampleResult } from '../src/example.ts'

const world = vi.hoisted(() => ({ path: '/' }))
vi.mock('next/navigation', () => ({ usePathname: () => world.path, notFound: () => { throw new Error('not found') } }))
vi.mock('../src/live.ts', () => ({ liveDataset: async () => loadDataset(), recordOf: async () => null }))
const { Nav } = await import('../src/app/nav.tsx')
const { default: Alerts } = await import('../src/app/alerts/page.tsx')
const { default: Hack } = await import('../src/app/hacks/[slug]/page.tsx')
const { default: Hacks } = await import('../src/app/hacks/page.tsx')
const { default: Home } = await import('../src/app/page.tsx')
const { default: Failed } = await import('../src/app/error.tsx')
const { Door } = await import('../src/app/door/door.tsx')
const { HackList } = await import('../src/app/hack-list.tsx')
const { default: sitemap } = await import('../src/app/sitemap.ts')
const { toHacks } = await import('../src/hacks.ts')
afterEach(() => vi.unstubAllEnvs())

const example = exampleResult(loadDataset())

test('what the front door says is there before the 3D door, and without it', () => {
  const html = renderToStaticMarkup(<Door hero="The check" line={['You just walked in.', 'So did the thief.']}>What happened</Door>)
  expect(html).toContain('An old approval is like this door.')
  expect(html.indexOf('The check')).toBeLessThan(html.indexOf('What happened')) // also the order for a screen reader
  expect(html).toMatch(/<button[^>]*class="[^"]*\binvisible\b[^"]*"[^>]*>Try to close this door/) // there is no door to close yet
})

// Ajar loads nothing from other sites, so the browser can refuse everything that is not ours.
test('the browser runs and calls only what comes from our own address', async () => {
  const [{ headers }] = await config.headers!()
  const policy = headers.find(h => h.key === 'Content-Security-Policy')!.value
  for (const rule of ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'"]) expect(policy.split('; ')).toContain(rule)
  expect(policy).not.toMatch(/https?:|\*/)
})

test('search engines find the page of every hack, and never a result', async () => {
  const urls = (await sitemap()).map(p => p.url)
  expect(urls).toContain('https://ajar-five.vercel.app/hacks/pooltogether')
  expect(urls.filter(u => u.includes('/hacks/'))).toHaveLength(loadDataset().incidents.length)
  expect(urls.join()).not.toMatch(/\/check|\/api/)
})

// Messages of the bot that people already have link to the old address.
test('an old link to a hack leads to its new address for good', async () => {
  expect(await config.redirects!()).toEqual([{ source: '/incidents/:slug', destination: '/hacks/:slug', permanent: true }])
})

test('the list, the page of a hack and the bot use one address for a hack', async () => {
  expect(renderToStaticMarkup(<HackList hacks={toHacks(loadDataset().incidents).slice(0, 1)} />)).toMatch(/href="\/hacks\/[a-z0-9-]+"/)
  expect(renderToStaticMarkup(await Hack({ params: Promise.resolve({ slug: 'pooltogether' }) }))).toContain('href="/hacks"')
  const urls = alert(example[0].contract, example).buttons!.flat().flatMap(b => ('url' in b ? [b.url] : []))
  expect(urls).toContain('https://ajar-five.vercel.app/hacks/pooltogether')
  expect(urls.join()).not.toContain('/incidents/')
})

test('a message that cannot name every contract links to the check of that wallet', () => {
  const wallet = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
  const six = Array.from({ length: 6 }, (_, i) => ({ ...example[0], contract: `0x${String(i + 1).padStart(40, '0')}` as Address }))
  expect(alert(wallet, six).text).toContain(`https://ajar-five.vercel.app/check#${wallet}`)
})

test('the menu shows where the visitor is, and has alerts only while there is a bot', () => {
  const current = (path: string) => {
    world.path = path
    return [...renderToStaticMarkup(<Nav alerts />).matchAll(/aria-current="page"[^>]*>([^<]+)</g)].map(m => m[1])
  }
  expect(['/', '/check', '/hacks', '/hacks/pooltogether', '/alerts', '/status'].map(current)).toEqual([['Check a wallet'], ['Check a wallet'], ['Hacks'], ['Hacks'], ['Alerts'], ['Status']])
  expect(renderToStaticMarkup(<Nav alerts={false} />)).not.toContain('/alerts')
})

test('the alerts page names our only bot, and shows a message exactly as the bot writes it', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', 'some_bot')
  const html = renderToStaticMarkup(await Alerts()).replaceAll('<!-- -->', '')
  expect(html).toContain('Our only bot is @some_bot')
  expect(html).toContain('href="https://t.me/some_bot"')
  expect(html).toContain('A hacked contract can take tokens from 0x1234…7890.')
  expect(html).toContain('- all your USDC. You hold 1,250 USDC now.')
  expect(html).toContain('The wallet is made up')
})

test('the picture of an alert stands before the details, with the buttons of a real one', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', 'some_bot')
  const html = renderToStaticMarkup(await Alerts())
  for (const { text } of alert(example[0].contract, example.slice(0, 1)).buttons!.flat()) expect(html).toContain(`>${text}</li>`)
  expect(html.indexOf('<figure')).toBeLessThan(html.indexOf('When it writes'))
})

test('the page of a hack asks first if it concerns the visitor, and shows ten contracts before the rest', async () => {
  const page = async (slug: string) => renderToStaticMarkup(await Hack({ params: Promise.resolve({ slug }) })).replaceAll('<!-- -->', '')
  const html = await page('unlock-protocol')
  expect(html.indexOf('Can it still take your tokens?')).toBeLessThan(html.indexOf('What happened'))
  expect(html).toContain('Show 58 more')
  expect(html.split('<details')[0].match(/basescan\.org\/address/g)).toHaveLength(10)
  expect(html.match(/basescan\.org\/address/g)).toHaveLength(68)
  expect(await page('pooltogether')).not.toContain('<details')
})

test('an address that was hacked on several chains stands once, with a way to each of them', async () => {
  const page = async (slug: string) => renderToStaticMarkup(await Hack({ params: Promise.resolve({ slug }) })).replaceAll('<!-- -->', '')
  const html = await page('butter-network')
  expect(html).toContain('12 hacked contracts')
  expect(html).toContain('at 2 addresses')
  for (const { address } of loadDataset().incidents.find(i => i.slug === 'butter-network')!.contracts) expect(html.split(`>${address}</span>`)).toHaveLength(2)
  expect(html.match(/href="https:[^"]+[/]address[/]0x/g)).toHaveLength(12)
  expect(await page('402bridge')).toContain('1 hacked contract<')
})

test('without a bot there is no alerts page', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', '')
  await expect(Alerts()).rejects.toThrow('not found')
})

const home = async () => renderToStaticMarkup(await Home()).replaceAll('<!-- -->', '')
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

test('the home page says what an approval is, and which subnets do the work', async () => {
  const text = words(await home())
  expect(text).toContain('Its contract may now move your USDC. This never expires.')
  for (const by of ['Desearch Subnet 22, 02:26 UTC Finds the reports on X', 'Harnyx Subnet 67, minutes later Researches the report and names the contracts', 'blockmachine Subnet 19, on the chain Reads the proof', 'blockmachine (Subnet 19) reads your approvals', 'Hippius (Subnet 75) keeps a locked copy']) expect(text).toContain(by)
  expect(text).toContain('the public list of Revoke.cash') // most hacks on it were not found by us
  expect(text).toContain('See if the subnets are working right now')
})

test('the home page tells its story in order, and what is there to be read comes after it', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', 'some_bot')
  const text = words(await home())
  const story = ['Can a hacked contract still take your tokens?', 'We check common tokens and NFTs against', 'You just walked in. So did the thief.', 'You approve an app', 'The app is hacked', 'Hear about the next hack', 'You revoke', 'How Ajar found the Velo hack', 'Then it looks at your wallet', 'Ajar and Revoke.cash', 'Questions']
  const places = story.map(part => text.indexOf(part))
  expect(places).not.toContain(-1)
  expect(places).toEqual(places.toSorted((a, b) => a - b))
  expect(text.match(/Is one of your doors still open\?/g)).toHaveLength(2) // over the wallet field for who walks, and at the end of the story for who does not
})

// The Velo case is true. So it says what we did by hand that day, and that it is one case.
test('the home page claims no more than we can show', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', 'some_bot')
  const text = words(await home())
  for (const said of ['One transaction takes USDC from 55 wallets.', 'That day we checked it by hand.', 'One case, not a statistic.', 'The hack is real. The wallet is made up.', 'Nobody can promise that', 'On 25 Dec 2026, 86,537 NFT approvals']) expect(text).toContain(said)
})

test('prices of Revoke.cash say in the same cell what is free there', async () => {
  expect(words(await home())).toContain('$99 a year, or free one chain at a time')
})

test('no page shows a hack by its slug', async () => {
  expect(renderToStaticMarkup(await Hacks())).toContain('Not listed: Arcadia Finance')
})

test('every way on from the home page is there', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', 'some_bot')
  const html = await home()
  for (const way of ['href="/hacks"', 'href="/hacks/velo-farm-bridge"', 'href="/alerts"', 'href="/status"', 'href="/check#example"', 'href="#inside"', 'id="how"', 'id="questions"', 'id="check"']) expect(html).toContain(way)
  expect(html).toMatch(/<a href="#inside"[^>]*walk-play[^>]*>Play the story/) // for a system that asks for less motion
})

test('without a bot the home page does not offer messages', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', '')
  const html = await home()
  expect(html).not.toMatch(/Telegram alerts|alerts on Telegram|on Telegram|Our bot|href="\/alerts"/)
  expect(html).toContain('Ajar shows which doors are open') // the phone shows something else then
})

test('where amounts stand, it says that they are estimates', async () => {
  expect(renderToStaticMarkup(await Hacks())).toContain('Amounts are estimates')
})

test('a page that is no list or result still leads to the check', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', 'some_bot')
  for (const html of [renderToStaticMarkup(await Alerts()), renderToStaticMarkup(<Failed retry={() => {}} />)]) expect(html).toMatch(/<a href="\/"[^>]*>Check a wallet/)
})

test('a page that failed says nothing good or bad about the wallet', () => {
  expect(renderToStaticMarkup(<Failed retry={() => {}} />)).toContain('it says nothing about your wallet')
})
