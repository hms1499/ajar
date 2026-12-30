import { type Address, encodeAbiParameters, encodeEventTopics, getAddress, type Hex, parseAbi } from 'viem'
import { expect, test, vi } from 'vitest'
import type { Task } from '../src/detect/harnyx.ts'
import { type ChainReader, isSensitive, namedContracts, prove as proveNamed, type Receipt, toReceipt, txHashes } from '../src/detect/prove.ts'

const at = (n: number) => getAddress(`0x${n.toString(16).padStart(40, '0')}`)
const tx = (n: number) => `0x${n.toString(16).padStart(64, '0')}` as Hex
const [HACKED, OTHER, THIEF, TOKEN, NFT] = [at(0xa1), at(0xa2), at(0xbad), at(0xc1), at(0xc2)]
const abi = parseAbi(['event Transfer(address indexed from, address indexed to, uint256 value)', 'event Approval(address indexed owner, address indexed spender, uint256 value)', 'event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value)'])
const abi721 = parseAbi(['event Transfer(address indexed from, address indexed to, uint256 indexed id)'])
const uint = (n: bigint) => encodeAbiParameters([{ type: 'uint256' }], [n])
const log = (address: Address, topics: unknown, data: Hex = '0x') => ({ address, topics, data }) as Receipt['logs'][number]
const move = (from: Address, value = 10n, token = TOKEN) => log(token, encodeEventTopics({ abi, eventName: 'Transfer', args: { from, to: THIEF } }), uint(value))
const approval = (owner: Address, spender = HACKED) => log(TOKEN, encodeEventTopics({ abi, eventName: 'Approval', args: { owner, spender } }), uint(0n))
const nft = (from: Address) => log(NFT, encodeEventTopics({ abi: abi721, eventName: 'Transfer', args: { from, to: THIEF, id: 1n } }))
const nft1155 = (from: Address) => log(NFT, encodeEventTopics({ abi, eventName: 'TransferSingle', args: { operator: THIEF, from, to: THIEF } }), encodeAbiParameters([{ type: 'uint256' }, { type: 'uint256' }], [1n, 1n]))

const task = (contracts = [{ chain: 'bnb', address: HACKED, source_marker: '' }], o = {}): Task => ({
  id: 't', status: 'completed', citations: null,
  output: { is_approval_incident: true, protocol: 'FooSwap', contracts, attacker_addresses: [], summary: '', ...o },
})
const prove = (t: Task, hashes: Hex[], chains: ChainReader) => proveNamed(namedContracts(t), hashes, chains)
// `now` lists who approves what today, as `owner>spender`. A wallet that never existed approves nothing.
function chain(receipts: Record<Hex, Partial<Receipt>>, now: string[] | 'all' = 'all'): ChainReader {
  return {
    receipt: vi.fn<ChainReader['receipt']>(async (chainId, hash) => (chainId === 56 && receipts[hash] ? { hash, from: THIEF, time: new Date(Date.UTC(2026, 11, 26, 0, Number(hash))), logs: [], ...receipts[hash] } : null)),
    approved: vi.fn<ChainReader['approved']>(async (_chainId, pairs) => pairs.map(p => (now === 'all' ? W.includes(p.owner) : now.includes(`${p.owner}>${p.spender}`)))),
    names: async (_chainId, tokens) => tokens.map(t => ({ symbol: t.nft ? 'Apes' : 'FOO', decimals: t.nft ? 0 : 18 })),
  }
}
const W = [1, 2, 3, 4].map(n => at(0xe0 + n))

test('three wallets emptied by somebody else prove a contract', async () => {
  const evidence = await prove(task(), [tx(1), tx(2)], chain({ [tx(1)]: { logs: W.slice(0, 3).map(w => move(w)) }, [tx(2)]: { logs: [] } }))
  expect(evidence).toEqual({
    date: '2026-12-26', wallets: 3, transactions: [{ chainId: 56, hash: tx(1) }],
    contracts: [{ chainId: 56, address: HACKED, wallets: 3 }],
    tokens: [{ chainId: 56, address: TOKEN, symbol: 'FOO', decimals: 18, nft: false, wallets: 3, amount: '30' }],
  })
})

test('one wallet in each of three transactions proves it too, with the date of the first', async () => {
  const evidence = await prove(task(), [tx(3), tx(1), tx(2)], chain({ [tx(1)]: { logs: [move(W[0])] }, [tx(2)]: { logs: [move(W[1])] }, [tx(3)]: { logs: [move(W[2])] } }))
  expect(evidence).toMatchObject({ wallets: 3, transactions: [1, 2, 3].map(n => ({ chainId: 56, hash: tx(n) })) })
})

test.each([
  ['two wallets', { logs: [move(W[0]), move(W[1]), move(W[1])] }, 'all'],
  ['wallets that approved something else', { logs: W.map(w => move(w)) }, W.map(w => `${w}>${OTHER}`)],
  ['transfers of nothing', { logs: W.map(w => move(w, 0n)) }, 'all'],
  ['new tokens, and tokens of the contract itself', { logs: [move(at(0)), move(HACKED), move(W[0]), move(W[1])] }, 'all'],
] as const)('%s prove nothing', async (_label, receipt, now) => {
  expect(await prove(task(), [tx(1)], chain({ [tx(1)]: receipt as Partial<Receipt> }, now as string[]))).toBeNull()
})

test('people who send their own transactions prove nothing', async () => {
  const own = Object.fromEntries(W.map((w, i) => [tx(i + 1), { from: w, logs: [move(w)] }]))
  expect(await prove(task(), W.map((_, i) => tx(i + 1)), chain(own))).toBeNull()
})

test('an approval in the logs counts, also when it is gone now', async () => {
  const logs = W.slice(0, 3).flatMap(w => [move(w), approval(w)])
  expect(await prove(task(), [tx(1)], chain({ [tx(1)]: { logs } }, []))).toMatchObject({ wallets: 3 })
  const elsewhere = W.slice(0, 3).flatMap(w => [move(w), approval(w, OTHER)])
  expect(await prove(task(), [tx(1)], chain({ [tx(1)]: { logs: elsewhere } }, []))).toBeNull()
})

test('counts NFTs of both kinds', async () => {
  const evidence = await prove(task(), [tx(1)], chain({ [tx(1)]: { logs: [nft(W[0]), nft(W[1]), nft1155(W[2])] } }))
  expect(evidence).toMatchObject({ wallets: 3, tokens: [{ address: NFT, symbol: 'Apes', nft: true, wallets: 3, amount: '3' }] })
})

test('leaves out contracts and tokens below three wallets, but never all tokens', async () => {
  const two = [{ chain: 'bnb', address: HACKED, source_marker: '' }, { chain: 'bnb', address: OTHER, source_marker: '' }]
  const now = [...W.map(w => `${w}>${HACKED}`), `${W[0]}>${OTHER}`]
  const small = at(0xc9)
  const evidence = await prove(task(two), [tx(1)], chain({ [tx(1)]: { logs: [...W.map(w => move(w)), move(W[0], 5n, small)] } }, now))
  expect(evidence!.contracts.map(c => c.address)).toEqual([HACKED])
  expect(evidence!.tokens.map(t => t.address)).toEqual([TOKEN])
  const each = await prove(task(), [tx(1)], chain({ [tx(1)]: { logs: W.slice(0, 3).map((w, i) => move(w, 1n, at(0xd0 + i))) } }))
  expect(each!.tokens).toHaveLength(3)
})

test('a transaction that is not on this chain is skipped, and one that could not be read stops the proof', async () => {
  const reader = chain({ [tx(1)]: { logs: W.map(w => move(w)) } })
  expect(await prove(task(), [tx(9), tx(1)], reader)).toMatchObject({ wallets: 4 })
  reader.receipt = async () => { throw new Error('refused') }
  await expect(prove(task(), [tx(1)], reader)).rejects.toThrow('refused')
})

test('reads nothing when Harnyx says it is not an approval hack, or names no contract we can check', async () => {
  const reader = chain({})
  expect(await prove(task(undefined, { is_approval_incident: false }), [tx(1)], reader)).toBeNull()
  expect(await prove(task([{ chain: 'other', address: HACKED, source_marker: '' }, { chain: 'bnb', address: '0x12' as Address, source_marker: '' }]), [tx(1)], reader)).toBeNull()
  expect(await prove({ ...task(), output: null }, [tx(1)], reader)).toBeNull()
  expect(reader.receipt).not.toHaveBeenCalled()
})

test('knows contracts that move tokens for everyone, in any letter case', () => {
  expect(isSensitive('0x000000000022D473030F116dDEE9F6B43aC78BA3')).toBe(true)
  expect(isSensitive('0x10ed43c718714eb63d5aa57b78b54704e256024e')).toBe(true)
  expect(isSensitive(HACKED)).toBe(false)
})

test('a token that says yes to everyone proves nothing, also through its own logs', async () => {
  const reader = chain({ [tx(1)]: { logs: W.flatMap(w => [move(w), approval(w)]) } })
  reader.approved = async (_chainId, pairs) => pairs.map(() => true)
  expect(await prove(task(), [tx(1)], reader)).toBeNull()
})

test('a token that never answers is left out, and the others still count', async () => {
  const silent = at(0xc9)
  const reader = chain({ [tx(1)]: { logs: [...W.map(w => move(w)), ...W.map(w => move(w, 1n, silent))] } })
  reader.approved = async (_chainId, pairs) => pairs.map(p => (p.token === silent ? null : W.includes(p.owner)))
  expect((await prove(task(), [tx(1)], reader))!.tokens.map(t => t.address)).toEqual([TOKEN])
})

test.each([
  ['some approvals of a token were', (i: number) => i % 2 === 0],
  ['all approvals were', () => true],
])('when %s refused, the proof stops instead of counting them as no', async (_label, refused) => {
  const reader = chain({ [tx(1)]: { logs: W.map(w => move(w)) } })
  reader.approved = async (_chainId, pairs) => pairs.map((p, i) => (refused(i) ? null : W.includes(p.owner)))
  await expect(prove(task(), [tx(1)], reader)).rejects.toThrow('could not be read')
})

test('a hack on two chains is proven on both, and a wallet that is on both counts once', async () => {
  const both = task([{ chain: 'bnb', address: HACKED, source_marker: '' }, { chain: 'base', address: OTHER, source_marker: '' }])
  const reader = chain({})
  reader.receipt = async (chainId, hash) => ((chainId === 56) === (hash === tx(1)) ? { hash, from: THIEF, time: new Date(Date.UTC(2026, 11, chainId === 56 ? 27 : 26)), logs: W.slice(0, 3).map(w => move(w)) } : null)
  expect(await prove(both, [tx(1), tx(2)], reader)).toMatchObject({
    date: '2026-12-26', wallets: 3,
    contracts: [{ chainId: 56, address: HACKED }, { chainId: 8453, address: OTHER }],
    tokens: [{ chainId: 56 }, { chainId: 8453 }],
    transactions: [{ chainId: 56, hash: tx(1) }, { chainId: 8453, hash: tx(2) }],
  })
})

test('reads the time from the logs, and skips a transaction that failed', () => {
  const raw = (o: object) => ({ status: '0x1', from: THIEF, logs: [{ ...move(W[0]), blockTimestamp: '0x6a4c5b00' }], ...o }) as unknown as Parameters<typeof toReceipt>[1]
  expect(toReceipt(tx(1), raw({}))).toMatchObject({ hash: tx(1), from: THIEF, time: new Date(0x6a4c5b00 * 1000) })
  expect(toReceipt(tx(1), raw({ status: '0x0' }))).toBeNull()
  expect(toReceipt(tx(1), raw({ logs: [] }))).toBeNull()
  expect(() => toReceipt(tx(1), raw({ logs: [move(W[0])] }))).toThrow('time')
})

test('finds transactions in the sources, the note and the posts, each once, and at most 25', () => {
  const t: Task = { ...task(), note: `see ${tx(2)}`, citations: [{ url: `https://bscscan.com/tx/${tx(1)}`, excerpts: [`${tx(2).toUpperCase().replace('0X', '0x')} and an address ${HACKED} and too long ${tx(3)}ff`] }, null] }
  expect(txHashes(t, [`post ${tx(4)}`])).toEqual([tx(4), tx(1), tx(2)])
  expect(txHashes(t, [Array.from({ length: 40 }, (_, i) => tx(i + 100)).join(' ')])).toHaveLength(25)
})

test('knows the names that Harnyx gives to all six chains', () => {
  const chains = ['ethereum', 'optimism', 'bnb', 'polygon', 'base', 'arbitrum', 'other']
  expect(namedContracts(task(chains.map(chain => ({ chain, address: HACKED, source_marker: '' })))).map(c => c.chainId)).toEqual([1, 10, 56, 137, 8453, 42161])
})
