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
const { default: Home } = await import('../src/app/page.tsx')
const { default: Failed } = await import('../src/app/error.tsx')
const { Door } = await import('../src/app/door/door.tsx')
const { HackList } = await import('../src/app/hack-list.tsx')
const { default: sitemap } = await import('../src/app/sitemap.ts')
const { toHacks } = await import('../src/hacks.ts')
afterEach(() => vi.unstubAllEnvs())

const example = exampleResult(loadDataset())

test('what the front door says is there before the 3D door, and without it', () => {
  const html = renderToStaticMarkup(<Door hack={{ slug: 'pooltogether', name: 'PoolTogether Pod Hack' }} hero="The check" line={['You just walked in.', 'So did the thief.']}>What happened</Door>)
  expect(html).toContain('href="/hacks/pooltogether"')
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

test('without a bot there is no alerts page', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', '')
  await expect(Alerts()).rejects.toThrow('not found')
})

const home = async () => renderToStaticMarkup(await Home()).replaceAll('<!-- -->', '')
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

test('the home page says what an approval is, and which subnets do the work', async () => {
  const text = words(await home())
  expect(text).toContain('Its contract may now move your USDC. This never expires.')
  for (const by of ['Desearch finds the report Subnet 22', 'Harnyx names the contract Subnet 67', 'blockmachine looks for proof Subnet 19', 'blockmachine reads your approvals Subnet 19', 'Hippius keeps a locked copy']) expect(text).toContain(by)
  expect(text).toContain('The public list of Revoke.cash') // most hacks on it were not found by us
  expect(text).toContain('See if they are working right now')
})

test('the home page tells its story in order, and ends where it began', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', 'some_bot')
  const text = words(await home())
  const story = ['Find out if', 'You just walked in. So did the thief.', 'Two weeks later', 'Why the door was open', 'It keeps happening', 'A hack we found ourselves', 'Ajar shows you which doors are open', 'Hear about the next hack', 'How Ajar works', 'Ajar and Revoke.cash', 'Questions', 'Is one of your doors still open?']
  const places = story.map(part => text.indexOf(part))
  expect(places).not.toContain(-1)
  expect(places).toEqual(places.toSorted((a, b) => a - b))
})

test('the home page shows the real parts, and a press on the picture of a result leads to the example', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', 'some_bot')
  const html = await home()
  expect(html.match(/ inert=""/g)).toHaveLength(2)
  expect(html).toContain(example[0].contract)
  expect(html).toMatch(/<a href="\/check#example" class="[^"]*after:absolute after:inset-0/) // lies over the picture
  for (const text of ['The wallet is made up', 'A hacked contract can take tokens from 0x1234…7890.', 'One case, not a statistic', 'Nobody can promise that', 'id="how"', 'id="questions"']) expect(html).toContain(text)
})

test('without a bot the home page does not offer messages', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', '')
  expect(await home()).not.toMatch(/Telegram alerts|alerts on Telegram|Your Telegram/)
})

test('the bars under the door are as long as their figures, and every figure has its day', async () => {
  const html = await home()
  expect([...html.matchAll(/style="width:([\d.]+)%"/g)].map(m => Number(m[1]))).toEqual([100, (53 / 55) * 100])
  expect(words(html)).toMatch(/15 Dec 2026 ?55 wallets lose USDC.*30 Dec 2026 ?53 still exposed.*on 25 Dec 2026, 86,537 NFT approvals/)
})

// Phones used to miss this, because it stood in a part that only wide screens had.
test('the home page says that the amounts are estimates', async () => {
  expect(await home()).toContain('Amounts are estimates')
})

test('a page that is no list or result still leads to the check', async () => {
  vi.stubEnv('TELEGRAM_BOT_NAME', 'some_bot')
  for (const html of [renderToStaticMarkup(await Alerts()), renderToStaticMarkup(<Failed retry={() => {}} />)]) expect(html).toMatch(/<a href="\/"[^>]*>Check a wallet/)
})

test('a page that failed says nothing good or bad about the wallet', () => {
  expect(renderToStaticMarkup(<Failed retry={() => {}} />)).toContain('it says nothing about your wallet')
})
