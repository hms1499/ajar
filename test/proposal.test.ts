import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import own from '../data/own.json' with { type: 'json' }
import { type Dataset, loadDataset, publicList, withOwn } from '../src/data.ts'
import type { Db } from '../src/db.ts'
import { ownerDecisions, prices, toHack } from '../src/detect/proposal.ts'
import type { Evidence } from '../src/detect/prove.ts'
import { formatStolen, stolenText } from '../src/view.ts'
import { testDb } from './db.ts'

const at = (n: number) => `0x${String(n).padStart(40, '0')}` as const
const evidence: Evidence = {
  date: '2026-12-26', wallets: 1234,
  contracts: [{ chainId: 56, address: at(1), wallets: 1200 }, { chainId: 56, address: at(2), wallets: 40 }],
  tokens: [
    { chainId: 56, address: at(11), symbol: 'FOO', decimals: 18, nft: false, wallets: 1200, amount: '2000000000000000000000000' },
    { chainId: 56, address: at(12), symbol: 'LP', decimals: 18, nft: false, wallets: 30, amount: '5' },
    { chainId: 56, address: at(13), symbol: 'Apes', decimals: 0, nft: true, wallets: 4, amount: '4' },
  ],
  transactions: [{ chainId: 56, hash: `0x${'ab'.repeat(32)}` }, { chainId: 56, hash: `0x${'cd'.repeat(32)}` }],
}
const priced = (price: number) => new Map([[`56:${at(11)}`, price]])
const lead = { id: '3', key: 'foo_swap', protocol: 'Foo Swap', posts: [{ id: '10', author: 'foo_swap' }, { id: '11', author: 'stranger' }, { id: '12', author: 'CertiKAlert' }] }

test('writes the entry from measured numbers, with the transactions first', () => {
  const { incident, tokens, nfts } = toHack(lead, evidence, priced(0.25), '2026-12-29')
  expect(incident).toEqual({
    slug: 'foo-swap-2026-12-26-3', name: 'Foo Swap Hack', date: '2026-12-26', checked: '2026-12-29', stolen: 0.5,
    description: 'On 26 Dec 2026, old approvals to 2 contracts on BNB Chain were used to move tokens out of 1,234 wallets, in transactions that their owners did not send. We counted this on-chain in 2 transactions. Anyone who ever approved one of these contracts should revoke. The amount stolen counts only tokens with a known price.',
    sources: [`https://bscscan.com/tx/0x${'ab'.repeat(32)}`, `https://bscscan.com/tx/0x${'cd'.repeat(32)}`, 'https://x.com/foo_swap/status/10', 'https://x.com/CertiKAlert/status/12'],
    contracts: [{ chainId: 56, address: at(1) }, { chainId: 56, address: at(2) }],
  })
  expect(tokens).toEqual([{ chainId: 56, address: at(11), symbol: 'FOO', decimals: 18 }, { chainId: 56, address: at(12), symbol: 'LP', decimals: 18 }])
  expect(nfts).toEqual([at(1), at(2)].map(contract => ({ chainId: 56, contract, address: at(13), name: 'Apes' })))
})

test('without a price the amount is unknown, and one contract reads as one', () => {
  const { incident } = toHack({ ...lead, key: at(1), protocol: 'visit evil.com' }, { ...evidence, contracts: evidence.contracts.slice(0, 1), transactions: evidence.transactions.slice(0, 1) }, new Map(), '2026-12-29')
  expect(incident).toMatchObject({ stolen: null, slug: `${at(1)}-2026-12-26-3`, name: '0x0000…0001 Hack' })
  expect(incident.description).toMatch('old approvals to 1 contract on BNB Chain')
  expect(incident.description).toMatch(/in 1 transaction\. Anyone who ever approved this contract should revoke\.$/)
  expect(incident.slug).toMatch(/^[a-z0-9-]+$/)
})

test('a hack on two chains names both, and keeps every token on its own chain', () => {
  const base = { ...evidence.tokens[0], chainId: 8453 as const }
  const { incident, tokens, nfts } = toHack(lead, { ...evidence, contracts: [evidence.contracts[0], { chainId: 8453, address: at(2), wallets: 9 }], tokens: [...evidence.tokens, base], transactions: [evidence.transactions[0], { chainId: 8453, hash: evidence.transactions[1].hash }] }, priced(0.25), '2026-12-29')
  expect(incident.description).toMatch('old approvals to 2 contracts on BNB Chain and Base were used')
  expect(incident.stolen).toBe(0.5)
  expect(incident.contracts.map(c => c.chainId)).toEqual([56, 8453])
  expect(incident.sources[1]).toMatch(/^https:\/\/basescan\.org\/tx\//)
  expect(tokens.map(t => t.chainId)).toEqual([56, 56, 8453])
  expect(nfts).toHaveLength(1)
})

test('two leads about one project on one day do not share a page', () => {
  const slug = (id: string) => toHack({ ...lead, id }, evidence, new Map(), '2026-12-29').incident.slug
  expect(slug('3')).not.toBe(slug('4'))
})

test('an unknown amount is never shown as zero', () => {
  expect([formatStolen(null), stolenText(null)]).toEqual(['Unknown', 'amount unknown'])
  expect(stolenText(0.304)).toBe('$304k stolen')
})

test('prices: asks for the tokens only, and no answer means unknown', async () => {
  const fetch = vi.fn(async (_url: string) => Response.json({ coins: { [`bsc:${at(11)}`]: { price: 0.25, confidence: 0.99 }, [`bsc:${at(12)}`]: { price: 9, confidence: 0.2 } } }))
  vi.stubGlobal('fetch', fetch)
  expect(await prices(evidence)).toEqual(priced(0.25))
  expect(fetch.mock.calls[0][0]).toBe(`https://coins.llama.fi/prices/historical/${Date.UTC(2026, 11, 26) / 1000}/bsc:${at(11)},bsc:${at(12)}`)
  vi.stubGlobal('fetch', async () => { throw new Error('down') })
  expect(await prices(evidence)).toEqual(new Map())
})

const hack = toHack(lead, evidence, new Map(), '2026-12-29')
test('an approved hack joins the list with its tokens, and gives way to an entry with the same contracts', () => {
  const merged = withOwn({ ...loadDataset(), ...publicList }, [hack])
  expect(merged.incidents.at(-1)).toEqual(hack.incident)
  expect(merged.tokens.filter(t => t.address === at(11))).toHaveLength(1)
  expect(merged.nfts.filter(n => n.address === at(13))).toHaveLength(2)
  const listed = { ...loadDataset(), ...publicList, incidents: [...publicList.incidents, { ...hack.incident, slug: 'public', checked: undefined }] }
  expect(withOwn(listed, [hack]).incidents.filter(i => i.contracts.some(c => c.address === at(1)))).toHaveLength(1)
  expect(withOwn(merged, [hack]).tokens).toHaveLength(merged.tokens.length)
})

let db: Db
beforeAll(async () => { db = await testDb() })
beforeEach(async () => {
  await db.query('truncate leads, posts, proposals restart identity')
  for (const decision of ['approved', 'rejected', 'removed', null]) {
    const { rows: [l] } = await db.query(`insert into leads (key, report) values ('x', 'y') returning id`)
    await db.query('insert into proposals (lead_id, hack, decision) values ($1, $2, $3)', [l.id, JSON.stringify({ ...hack, incident: { ...hack.incident, slug: String(decision) } }), decision])
  }
})
test('reads what the owner approved, and what the owner took off again', async () => {
  const { approved, hidden } = await ownerDecisions(db)
  expect(approved.map(h => h.incident.slug)).toEqual(['approved'])
  expect(hidden.sort()).toEqual(['rejected', 'removed'])
})

test('a hack that was copied into data/own.json disappears when the owner removes it', () => {
  const [mine] = own.incidents
  const data = { ...loadDataset(), ...publicList }
  expect(withOwn(data).incidents.map(i => i.slug)).toContain(mine.slug)
  expect(withOwn(data, [], [mine.slug]).incidents.map(i => i.slug)).not.toContain(mine.slug)
})

const cache = vi.hoisted(() => ({ list: vi.fn(), own: vi.fn() }))
vi.mock('next/cache', () => ({ unstable_cache: (_read: unknown, [key]: string[]) => (key === 'own-hacks' ? cache.own : cache.list), revalidateTag: vi.fn() }))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})
test('the site keeps the hacks it knew when the database is down, and the public list does not depend on it', async () => {
  vi.stubEnv('DATABASE_URL', 'postgres://somewhere')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const { liveDataset } = await import('../src/live.ts')
  const slugs = async () => ((await liveDataset()) as Dataset).incidents.map(i => i.slug)
  cache.list.mockResolvedValue({ ...publicList, sourceCommit: 'new' })
  cache.own.mockRejectedValue(new Error('down'))
  expect(await slugs()).not.toContain(hack.incident.slug)
  cache.own.mockResolvedValue({ approved: [hack], hidden: [] })
  expect(await slugs()).toContain(hack.incident.slug)
  cache.own.mockRejectedValue(new Error('down'))
  expect(await slugs()).toContain(hack.incident.slug)
  expect((await liveDataset()).sourceCommit).toBe('new')
  cache.list.mockRejectedValue(new Error('down'))
  expect(await slugs()).toContain(hack.incident.slug)
  vi.stubEnv('DATABASE_URL', '')
  cache.own.mockClear()
  await liveDataset()
  expect(cache.own).not.toHaveBeenCalled()
})
