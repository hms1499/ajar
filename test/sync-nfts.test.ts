import { type Address, type Hex, HttpRequestError, pad, TimeoutError } from 'viem'
import { expect, test, vi } from 'vitest'
import { type Grant, pickCollections, readRange, retryDelay, toGrants, workingCollections } from '../scripts/sync-nfts.ts'
import { cleanName } from '../src/names.ts'

const address = (n: number): Address => `0x${String(n).padStart(40, '0')}`
const POD: Address = '0x6F5587E191C8b222F634C78111F97c4851663ba4'
const grant = (contract: number, collection: number, wallet: number): Grant => ({ contract: address(contract), collection: address(collection), wallet: address(wallet) })
const ok = <T>(result: T) => ({ status: 'success' as const, result })
const failed = { status: 'failure' as const }

test('collections are ranked by different wallets, not by events', () => {
  const grants = [...Array(5).fill(grant(9, 20, 1)), grant(9, 21, 1), grant(9, 21, 2), grant(9, 21, 3)]
  expect(pickCollections(grants, 1)).toEqual([{ contract: address(9), address: address(21) }])
})

test('the limit applies to each hacked contract separately', () => {
  const grants = [grant(9, 20, 1), grant(9, 20, 2), grant(9, 21, 1), grant(8, 21, 1)]
  expect(pickCollections(grants, 1)).toEqual([
    { contract: address(9), address: address(20) },
    { contract: address(8), address: address(21) },
  ])
})

// 200 collections: 1% is 2, and 10% is 20.
const many = Array.from({ length: 200 }, (_, i) => ({ contract: address(9), address: address(1000 + i) }))
const answers = <T,>(value: T, failures: number) => many.map((_, i) => (i < failures ? failed : ok(value)))

test('drops a collection that says yes to everyone, and one that does not answer', () => {
  const probes = answers(0n, 1)
  probes[5] = ok(1n)
  const kept = workingCollections(many, probes, answers('Apes', 0)).map(n => n.address)
  expect(kept).toEqual(many.map(m => m.address).filter((_, i) => i !== 0 && i !== 5))
})

test('a collection without a name shows its short address', () => {
  const [first, second] = workingCollections([{ contract: address(9), address: POD }, ...many], [ok(0n), ...answers(0n, 0)], [failed, ...answers('Apes', 0)])
  expect([first.name, second.name]).toEqual(['0x6F55…3ba4', 'Apes'])
})

test.each([
  ['more than 1% of the collections do not answer', answers(0n, 3), answers('Apes', 0)],
  ['more than 10% of the names are missing', answers(0n, 0), answers('Apes', 21)],
  ['no collection is left', answers(1n, 0), answers('Apes', 0)],
])('writes nothing when %s', (_label, probes, names) => expect(() => workingCollections(many, probes, names)).toThrow('Nothing was changed'))

test.each([
  ['a normal name is unchanged', 'Bored Ape Yacht Club', 'Bored Ape Yacht Club'],
  ['a version number is not a link', 'Meebits v1.5', 'Meebits v1.5'],
  ['hidden and right-to-left characters are removed', 'Bored\u202E \u200BApe\u0000', 'Bored Ape'],
  ['line breaks and double spaces become one space', ' Bored\n\n  Ape ', 'Bored Ape'],
  ['a long name is cut', 'A'.repeat(93), `${'A'.repeat(39)}…`],
  ['an empty name becomes the short address', ' ', '0x6F55…3ba4'],
  ['a link becomes the short address', 'https://x.io', '0x6F55…3ba4'],
  ['a bare domain becomes the short address', 'claim at x.com', '0x6F55…3ba4'],
  ['a domain in another alphabet becomes the short address', 'ajar-claim.рф', '0x6F55…3ba4'],
  ['a domain with a full-width dot becomes the short address', 'x。com', '0x6F55…3ba4'],
  ['a domain hidden behind a zero-width character is still found', 'claim at x\u200B.com', '0x6F55…3ba4'],
])('%s', (_label, name, shown) => expect(cleanName(name, POD)).toBe(shown))

// The message of a failed request repeats the request, so it can hold "429" inside an address.
test('waits long only when the RPC says there are too many requests', () => {
  const body = { method: 'eth_getLogs', params: ['0x4290000000000000000000000000000000000429'] }
  expect(retryDelay(new TimeoutError({ body, url: 'https://rpc.example' }))).toBe(1_000)
  expect(retryDelay(new HttpRequestError({ body, url: 'https://rpc.example', status: 500 }))).toBe(1_000)
  expect(retryDelay(new HttpRequestError({ body, url: 'https://rpc.example', status: 429 }))).toBe(30_000)
})

const log = (approved: boolean) => ({
  address: address(20),
  topics: ['0x17', pad(address(1)), pad(address(9))] as [Hex, ...Hex[]],
  data: pad(approved ? '0x01' : '0x00'),
})

test('an approval is counted, and a removed one is not', () => expect(toGrants([log(true), log(false)])).toEqual([grant(9, 20, 1)]))

test('a range that fails is split until every block is read exactly once', async () => {
  vi.useFakeTimers()
  const blocks: number[] = []
  const reading = readRange(
    async (from, to) => {
      if (to - from + 1 > 3_000) throw new Error('too many results')
      for (let b = from; b <= to; b++) blocks.push(b)
      return [from]
    },
    50_000,
    59_999,
  )
  await vi.runAllTimersAsync()
  await reading
  vi.useRealTimers()
  expect(blocks).toEqual(Array.from({ length: 10_000 }, (_, i) => 50_000 + i))
})

test('a range that never answers throws, so no approval is missed in silence', async () => {
  vi.useFakeTimers()
  const reading = expect(readRange(async () => Promise.reject(new Error('down')), 0, 9_999)).rejects.toThrow('down')
  await vi.runAllTimersAsync()
  await reading
  vi.useRealTimers()
})
