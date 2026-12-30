import type { Address } from 'viem'
import { expect, test, vi } from 'vitest'
import { type Call, checkChain, checkWallet, liveReader, type Read, type Reader, withFallback } from '../src/check.ts'
import { CHAIN_IDS, type ChainId } from '../src/chains.ts'
import type { Dataset, Token } from '../src/data.ts'

const address = (n: number): Address => `0x${String(n).padStart(40, '0')}`
const W = address(1)
const token = (chainId: ChainId, symbol: string, n: number): Token => ({ chainId, address: address(n), symbol, decimals: 6 })
const incident = {
  slug: 'x',
  name: 'X Hack',
  date: '2026-01-01',
  description: '',
  stolen: 1,
  sources: [],
  contracts: CHAIN_IDS.map(chainId => ({ chainId, address: address(9) })),
}
const data: Dataset = { sourceCommit: 'c', listDate: '2026-01-01', incidents: [incident], skipped: [], tokens: CHAIN_IDS.map(id => token(id, 'USDC', 10)), nfts: [] }
const twoTokens: Dataset = { ...data, tokens: [token(1, 'USDC', 10), token(1, 'DAI', 11)] }

const nfts: Dataset = { ...data, tokens: [], nfts: [{ chainId: 1, contract: address(9), address: address(20), name: 'Apes' }] }

const ok = (result: bigint): Read => ({ status: 'success', result })
const viaBackup = (result: bigint): Read => ({ status: 'success', result, backup: true })
const failed: Read = { status: 'failure' }
const answer = (f: (call: Call) => Read): Reader => async (_id, calls) => calls.map(f)

test('a nonzero allowance is an exposure with its balance', async () => {
  const [eth] = await checkWallet(W, data, answer(c => ok(c.functionName === 'allowance' ? 5n : 3n)))
  expect(eth).toMatchObject({ chainId: 1, state: 'exposed', checks: 1, failed: 0 })
  expect(eth.exposures).toEqual([
    { chainId: 1, incident, contract: address(9), token: data.tokens[0], allowance: 5n, balance: 3n },
  ])
})

test('asks for the approval the wallet gave to the hacked contract', async () => {
  const seen: Call[] = []
  await checkWallet(W, twoTokens, async (id, calls) => {
    if (id === 1) seen.push(...calls)
    return calls.map(() => ok(0n))
  })
  expect(seen).toEqual([
    { address: address(10), functionName: 'allowance', args: [W, address(9)] },
    { address: address(11), functionName: 'allowance', args: [W, address(9)] },
  ])
})

test('all zero allowances is clear on every chain, in chain order', async () => {
  const results = await checkWallet(W, data, answer(() => ok(0n)))
  expect(results.map(r => [r.chainId, r.state])).toEqual(CHAIN_IDS.map(id => [id, 'clear']))
})

test('one failed read makes the chain unknown, never clear', async () => {
  const [eth] = await checkWallet(W, twoTokens, answer(c => (c.address === address(11) ? failed : ok(0n))))
  expect(eth).toMatchObject({ state: 'unknown', checks: 2, failed: 1 })
})

test('a reader that throws affects only its own chain', async () => {
  const results = await checkWallet(W, data, async (id, calls) => {
    if (id === 1) throw new Error('rate limited')
    return calls.map(() => ok(0n))
  })
  expect(results.map(r => r.state)).toEqual(CHAIN_IDS.map(id => (id === 1 ? 'unknown' : 'clear')))
  expect(results[0].failed).toBe(1)
})

test('a reader that returns too few answers is unknown, not clear', async () => {
  const [eth] = await checkWallet(W, twoTokens, async () => [ok(0n)])
  expect(eth).toMatchObject({ state: 'unknown', failed: 1 })
})

test('a chain with nothing to check is unknown, not clear', async () => {
  const results = await checkWallet(W, twoTokens, answer(() => ok(0n)))
  expect(results.map(r => r.state)).toEqual(CHAIN_IDS.map(id => (id === 1 ? 'clear' : 'unknown')))
})

test('an exposure is still reported when other reads fail', async () => {
  const reader = answer(c => (c.address === address(11) ? failed : ok(5n)))
  const [eth] = await checkWallet(W, twoTokens, reader)
  expect(eth).toMatchObject({ state: 'exposed', failed: 1 })
  expect(eth.exposures).toHaveLength(1)
})

test('a failed balance read keeps the exposure with a null balance', async () => {
  const [eth] = await checkWallet(W, data, answer(c => (c.functionName === 'allowance' ? ok(5n) : failed)))
  expect(eth).toMatchObject({ state: 'exposed', failed: 0 })
  expect(eth.exposures[0].balance).toBeNull()
})

test('a balance read that throws keeps the exposure with a null balance', async () => {
  const [eth] = await checkWallet(W, data, async (_id, calls) => {
    if (calls[0].functionName === 'balanceOf') throw new Error('rate limited')
    return calls.map(() => ok(5n))
  })
  expect(eth.exposures[0].balance).toBeNull()
})

const calls = [10, 11, 12].map((n): Call => ({ address: address(n), functionName: 'allowance', args: [W, address(9)] }))

test('the backup is asked only for the reads that failed, and answers keep their place', async () => {
  const asked: Call[][] = []
  const read = withFallback(
    async () => [ok(1n), failed, ok(3n)],
    async (_id, c) => {
      asked.push(c)
      return [ok(2n)]
    },
  )
  expect(await read(1, calls)).toEqual([ok(1n), viaBackup(2n), ok(3n)])
  expect(asked).toEqual([[calls[1]]])
})

test('the backup is not called when the primary answers everything', async () => {
  const read = withFallback(answer(() => ok(0n)), async () => expect.unreachable('backup was called'))
  expect(await read(1, calls)).toEqual([ok(0n), ok(0n), ok(0n)])
})

test('a primary that throws sends every read to the backup', async () => {
  const down: Reader = async () => {
    throw new Error('down')
  }
  expect(await withFallback(down, answer(() => ok(7n)))(1, calls)).toEqual([viaBackup(7n), viaBackup(7n), viaBackup(7n)])
})

test('when both fail the chain is unknown, not clear', async () => {
  const down: Reader = async () => {
    throw new Error('down')
  }
  expect(await checkChain(W, 1, data, withFallback(down, down))).toMatchObject({ state: 'unknown', failed: 1 })
})

test('counts how many approvals the backup answered, so the page can name its source', async () => {
  const read = withFallback(answer(c => (c.address === address(11) ? failed : ok(0n))), answer(() => ok(0n)))
  expect(await checkChain(W, 1, twoTokens, read)).toMatchObject({ state: 'clear', checks: 2, failed: 0, backup: 1 })
})

const approvedBy = (wallet: Address) => (c: Call) => (c.args[0] === wallet ? 1n : 0n)

test('an open NFT approval is an exposure with the number held', async () => {
  const result = await checkChain(W, 1, nfts, answer(c => ok(c.functionName === 'balanceOf' ? 2n : approvedBy(W)(c))))
  expect(result).toMatchObject({ state: 'exposed', checks: 1, failed: 0 })
  expect(result.exposures).toEqual([
    {
      chainId: 1,
      incident,
      contract: address(9),
      token: { chainId: 1, address: address(20), symbol: 'Apes', decimals: 0, nft: true },
      allowance: 1n,
      balance: 2n,
    },
  ])
})

test('asks the collection about the wallet and the hacked contract', async () => {
  const seen: Call[] = []
  await checkChain(W, 1, nfts, async (_id, calls) => {
    seen.push(...calls)
    return calls.map(() => ok(0n))
  })
  expect(seen).toEqual([{ address: address(20), functionName: 'isApprovedForAll', args: [W, address(9)] }])
})

test('an NFT approval whose balance cannot be read is still an exposure', async () => {
  const result = await checkChain(W, 1, nfts, answer(c => (c.functionName === 'balanceOf' ? failed : ok(approvedBy(W)(c)))))
  expect(result.state).toBe('exposed')
  expect(result.exposures[0].balance).toBeNull()
})

test('a failed NFT read makes the chain unknown, never clear', async () =>
  expect(await checkChain(W, 1, nfts, answer(() => failed))).toMatchObject({ state: 'unknown', checks: 1, failed: 1 }))

test('a collection is asked only about the contract it was approved to', async () => {
  const contracts = [...incident.contracts, { chainId: 1 as const, address: address(8) }]
  const result = await checkChain(W, 1, { ...nfts, incidents: [{ ...incident, contracts }] }, answer(() => ok(0n)))
  expect(result).toMatchObject({ state: 'clear', checks: 1 })
})

test('a primary that answers nothing is left alone for 30 seconds, on that chain only', async () => {
  vi.useFakeTimers()
  const asked: ChainId[] = []
  let up = false
  const read = withFallback(
    async (id, c) => {
      asked.push(id)
      return up ? c.map(() => ok(1n)) : []
    },
    answer(() => ok(7n)),
  )
  await read(1, calls)
  up = true
  expect(await read(1, calls)).toEqual([viaBackup(7n), viaBackup(7n), viaBackup(7n)])
  await read(56, calls)
  expect(asked).toEqual([1, 56])
  vi.advanceTimersByTime(30_001)
  expect(await read(1, calls)).toEqual([ok(1n), ok(1n), ok(1n)])
  vi.useRealTimers()
})

test('a primary that answers some reads is asked again at once', async () => {
  let asked = 0
  const read = withFallback(async () => (asked++, [ok(1n), failed, failed]), answer(() => ok(7n)))
  await read(1, calls)
  await read(1, calls)
  expect(asked).toBe(2)
})

// An ERC-1155 collection has no balance to read, so both sources fail and neither is at fault.
test('a read that no source can answer does not make the primary rest', async () => {
  let asked = 0
  const read = withFallback(async () => (asked++, [failed, failed, failed]), answer(() => failed))
  await read(1, calls)
  await read(1, calls)
  expect(asked).toBe(2)
})

// Anyone can deploy a collection that claims every wallet approved a hacked contract.
test('a collection that says yes to a stranger too is not an exposure', async () =>
  expect(await checkChain(W, 1, nfts, answer(() => ok(1n)))).toMatchObject({ state: 'clear', exposures: [], failed: 0 }))

test('the stranger is a different address each time, so a collection cannot prepare for it', async () => {
  const strangers = new Set<Address>()
  const read = answer(c => {
    if (c.functionName === 'isApprovedForAll' && c.args[0] !== W) strangers.add(c.args[0])
    return ok(approvedBy(W)(c))
  })
  await checkChain(W, 1, nfts, read)
  await checkChain(W, 1, nfts, read)
  expect(strangers.size).toBe(2)
})

test('an NFT exposure is kept when the question about a stranger fails', async () => {
  const read = answer(c => (c.args[0] === W ? ok(1n) : failed))
  expect(await checkChain(W, 1, nfts, read)).toMatchObject({ state: 'exposed', failed: 0 })
})

// PublicNode on Polygon refuses an answer over 100 kB. Asked for 1,000 at once, it gives none, and the chain reads as unknown whenever Subnet 19 is busy.
test('the backup is asked for at most 500 approvals at a time', async () => {
  const asked: number[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (!url.includes('polygon-bor-rpc.publicnode.com')) throw new Error('Subnet 19 is down')
    asked.push(String(init.body).split('dd62ed3e').length - 1) // one for each allowance
    return Response.json({ jsonrpc: '2.0', id: 1, error: { code: 3, message: 'not needed here' } })
  })
  await liveReader(137, Array.from({ length: 1197 }, (_, i): Call => ({ address: address(10), functionName: 'allowance', args: [W, address(i + 1)] })))
  vi.unstubAllGlobals()
  expect(asked.toSorted()).toEqual([197, 500, 500])
})
