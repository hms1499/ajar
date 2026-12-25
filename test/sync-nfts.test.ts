import { type Address, HttpRequestError, TimeoutError } from 'viem'
import { expect, test } from 'vitest'
import { cleanName, type Grant, pickCollections, retryDelay, workingCollections } from '../scripts/sync-nfts.ts'

const address = (n: number): Address => `0x${String(n).padStart(40, '0')}`
const POD: Address = '0x6F5587E191C8b222F634C78111F97c4851663ba4'
const grant = (contract: number, collection: number, wallet: number): Grant => ({ contract: address(contract), collection: address(collection), wallet: address(wallet) })
const ok = <T>(result: T) => ({ status: 'success' as const, result })
const failed = { status: 'failure' as const }
const picked = [20, 21, 22].map(n => ({ contract: address(9), address: address(n) }))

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

test('drops a collection that says yes to everyone, and one that does not answer', () =>
  expect(workingCollections(picked, [ok(0n), ok(1n), failed], [ok('Apes'), ok('Fake'), ok('Broken')])).toEqual([
    { chainId: 1, contract: address(9), address: address(20), name: 'Apes' },
  ]))

test('a run where most collections do not answer throws, because that is an outage', () =>
  expect(() => workingCollections(picked, [ok(0n), failed, failed], [ok('Apes'), failed, failed])).toThrow('Nothing was changed'))

test('a run where nothing answers throws, so it can never write an empty list', () =>
  expect(() => workingCollections(picked, [failed, failed, failed], [failed, failed, failed])).toThrow('Nothing was changed'))

test('a collection without a name shows its short address', () => {
  const some = [{ contract: address(9), address: POD }, ...picked]
  expect(workingCollections(some, some.map(() => ok(0n)), [failed, ok('A'), ok('B'), ok('C')]).map(n => n.name)).toEqual(['0x6F55…3ba4', 'A', 'B', 'C'])
})

test('a run where most names could not be read throws, because nearly every collection has one', () =>
  expect(() => workingCollections(picked, picked.map(() => ok(0n)), [ok('Apes'), failed, failed])).toThrow('Nothing was changed'))

test.each([
  ['a normal name is unchanged', 'Bored Ape Yacht Club', 'Bored Ape Yacht Club'],
  ['a version number is not a link', 'Meebits v1.5', 'Meebits v1.5'],
  ['hidden and right-to-left characters are removed', 'Bored\u202E \u200BApe\u0000', 'Bored Ape'],
  ['line breaks and double spaces become one space', ' Bored\n\n  Ape ', 'Bored Ape'],
  ['a long name is cut', 'A'.repeat(93), `${'A'.repeat(39)}…`],
  ['an empty name becomes the short address', ' ', '0x6F55…3ba4'],
  ['a link becomes the short address', 'https://x.io', '0x6F55…3ba4'],
  ['a bare domain becomes the short address', 'claim at x.com', '0x6F55…3ba4'],
  ['a domain hidden behind a zero-width character is still found', 'claim at x\u200B.com', '0x6F55…3ba4'],
])('%s', (_label, name, shown) => expect(cleanName(name, POD)).toBe(shown))

// The message of a failed request repeats the request, so it can hold "429" inside an address.
test('waits long only when the RPC says there are too many requests', () => {
  const body = { method: 'eth_getLogs', params: ['0x4290000000000000000000000000000000000429'] }
  expect(retryDelay(new TimeoutError({ body, url: 'https://rpc.example' }))).toBe(1_000)
  expect(retryDelay(new HttpRequestError({ body, url: 'https://rpc.example', status: 500 }))).toBe(1_000)
  expect(retryDelay(new HttpRequestError({ body, url: 'https://rpc.example', status: 429 }))).toBe(30_000)
})
