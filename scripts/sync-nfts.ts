// Rebuilds data/nfts.json: the NFT collections whose owners approved a hacked contract on Ethereum.
// Reads the whole history of approval events, which takes about 20 minutes. A stopped run resumes from .cache/.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { type Address, createPublicClient, getAddress, type Hex, http, HttpRequestError, numberToHex, pad, parseAbi, slice, toEventSelector } from 'viem'
import { CHAINS } from '../src/chains.ts'
import { liveReader, randomWallet, type Read } from '../src/check.ts'
import { loadDataset, type NftApproval } from '../src/data.ts'
import { shortAddress } from '../src/report.ts'

export type Grant = { contract: Address; collection: Address; wallet: Address }
type Collection = { contract: Address; address: Address }

// SN19 serves only the newest 10,000 blocks without a key, so the history comes from a public RPC.
const HISTORY_RPC = 'https://rpc.mevblocker.io'
const FIRST_BLOCK = 5_000_000 // early 2018, when the first NFT standard appeared
const WINDOW = 10_000 // the most this RPC allows
const SMALLEST_WINDOW = 100
const WORKERS = 4
const PER_CONTRACT = 3_000 // on 25 December 2026 this covered 93% of approvals; 500 covered 79%
const MAX_NAME = 40
const CACHE = new URL('../.cache/nft-grants.jsonl', import.meta.url)

const sleep = (ms: number) => new Promise(done => setTimeout(done, ms))

export function pickCollections(grants: Grant[], limit: number): Collection[] {
  return [...Map.groupBy(grants, g => g.contract)].flatMap(([contract, given]) =>
    [...Map.groupBy(given, g => g.collection)]
      .map(([address, g]) => ({ address, wallets: new Set(g.map(x => x.wallet)).size }))
      .sort((a, b) => b.wallets - a.wallets)
      .slice(0, limit)
      .map(({ address }) => ({ contract, address })),
  )
}

// The collection chooses its own name, so it is untrusted text shown next to a "Revoke" button.
export function cleanName(name: string, address: Address): string {
  const plain = name.normalize('NFKC').replaceAll('。', '.').replace(/\s/g, ' ').replace(/\p{C}/gu, '').replace(/ +/g, ' ').trim()
  if (!plain || /:\/\/|[\p{L}\p{N}]\.\p{L}{2,}/u.test(plain)) return shortAddress(address)
  const letters = [...plain]
  return letters.length > MAX_NAME ? `${letters.slice(0, MAX_NAME - 1).join('')}…` : plain
}

// `probes` asks each collection about a wallet that never approved anything. A yes means it says yes to everyone.
export function workingCollections(picked: Collection[], probes: Read[], names: ({ status: 'success'; result: string } | { status: 'failure' })[]): NftApproval[] {
  // On 25 December 2026, 0.02% of the collections did not answer and 4% had no name. Many more means the RPC failed, and wallets would read as clear.
  for (const [what, answers, limit] of [['answers', probes, 0.01], ['names', names, 0.1]] as const) {
    const missing = answers.filter(a => a.status === 'failure').length
    if (missing > picked.length * limit) throw new Error(`${missing} of ${picked.length} ${what} could not be read. Nothing was changed. Try again in a minute.`)
  }
  const kept = picked.flatMap(({ contract, address }, i) => {
    const probe = probes[i]
    if (probe.status === 'failure' || probe.result !== 0n) return []
    const name = names[i]
    return [{ chainId: 1 as const, contract, address, name: cleanName(name.status === 'success' ? name.result : '', address) }]
  })
  if (!kept.length) throw new Error('No collection is left. Nothing was changed.')
  return kept
}

// Most answers take half a second. A range nobody asked for lately can take over 5 s, and is quick on the next try.
const history = createPublicClient({ chain: CHAINS[1].chain, transport: http(HISTORY_RPC, { timeout: 5_000, retryCount: 0 }) })

export const retryDelay = (error: unknown) => (error instanceof HttpRequestError && error.status === 429 ? 30_000 : 1_000)

export const toGrants = (logs: { address: Address; topics: [] | [Hex, ...Hex[]]; data: Hex }[]): Grant[] =>
  logs.flatMap(({ address, topics: [, owner, operator], data }) =>
    owner && operator && /[1-9a-f]/.test(data.slice(2))
      ? [{ contract: getAddress(slice(operator, 12)), collection: getAddress(address), wallet: getAddress(slice(owner, 12)) }]
      : [],
  )

// A range that fails twice is split in half, because it may hold too many events. A small one that fails twice stops the script.
export async function readRange<T>(read: (from: number, to: number) => Promise<T[]>, from: number, to: number): Promise<T[]> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await read(from, to)
    } catch (error) {
      if (to - from < SMALLEST_WINDOW && attempt) throw error
      await sleep(retryDelay(error))
    }
  }
  const middle = Math.floor((from + to) / 2)
  return [...(await readRange(read, from, middle)), ...(await readRange(read, middle + 1, to))]
}

async function scan(operators: Address[]): Promise<Grant[]> {
  const topics = [toEventSelector('ApprovalForAll(address,address,bool)'), null, operators.map(o => pad(o))]
  const read = async (from: number, to: number) =>
    toGrants(await history.request({ method: 'eth_getLogs', params: [{ fromBlock: numberToHex(from), toBlock: numberToHex(to), topics }] }))
  const key = operators.join()
  const saved = existsSync(CACHE) ? readFileSync(CACHE, 'utf8').trim().split('\n').map(line => JSON.parse(line)) : []
  const resume = saved[0]?.key === key
  const grants: Grant[] = []
  const done = new Set<number>()
  if (resume) {
    for (const w of saved.slice(1)) {
      done.add(w.from)
      for (const [contract, collection, wallet] of w.grants) grants.push({ contract, collection, wallet })
    }
  } else {
    mkdirSync(new URL('.', CACHE), { recursive: true })
    writeFileSync(CACHE, `${JSON.stringify({ key })}\n`)
  }
  const head = Number(await history.getBlockNumber())
  const windows: number[] = []
  for (let from = FIRST_BLOCK; from <= head; from += WINDOW) if (!done.has(from)) windows.push(from)
  console.log(`Blocks ${FIRST_BLOCK} to ${head}: ${windows.length} windows to read, ${done.size} already read`)
  let count = 0
  await Promise.all(
    Array.from({ length: WORKERS }, async () => {
      for (let from = windows.shift(); from !== undefined; from = windows.shift()) {
        const last = from + WINDOW - 1
        const found = await readRange(read, from, Math.min(last, head))
        // The newest window is still growing, so the next run reads it again.
        if (last <= head) appendFileSync(CACHE, `${JSON.stringify({ from, grants: found.map(g => [g.contract, g.collection, g.wallet]) })}\n`)
        for (const g of found) grants.push(g)
        if (++count % 100 === 0) console.log(`${count} read, ${windows.length} left, ${grants.length} approvals`)
      }
    }),
  )
  return grants
}

async function main() {
  const { incidents } = loadDataset()
  const operators = [...new Set(incidents.flatMap(i => i.contracts.filter(c => c.chainId === 1).map(c => getAddress(c.address))))].sort()
  const grants = await scan(operators)
  const picked = pickCollections(grants, PER_CONTRACT)
  const client = createPublicClient({ chain: CHAINS[1].chain, transport: http(CHAINS[1].rpcUrl, { timeout: 20_000 }) })
  const abi = parseAbi(['function name() view returns (string)'])
  const stranger = randomWallet()
  // A name call is 4 bytes, so this is 500 names per request. All of them in one request is refused.
  const [probes, names] = await Promise.all([
    liveReader(1, picked.map(p => ({ address: p.address, functionName: 'isApprovedForAll' as const, args: [stranger, p.contract] }))),
    client.multicall({ contracts: picked.map(p => ({ address: p.address, abi, functionName: 'name' as const })), batchSize: 2_000 }),
  ])
  const nfts = workingCollections(picked, probes, names)
  writeFileSync(new URL('../data/nfts.json', import.meta.url), `[\n${nfts.map(n => JSON.stringify(n)).join(',\n')}\n]\n`)

  const pair = (contract: string, collection: string) => `${contract} ${collection}`
  const kept = new Set(nfts.map(n => pair(n.contract, n.address)))
  const yesToAll = probes.filter(p => p.status === 'success' && p.result !== 0n).length
  console.log(`${nfts.length} kept, ${yesToAll} say yes to everyone, ${probes.filter(p => p.status === 'failure').length} did not answer, ${names.filter(n => n.status === 'failure').length} have no name`)
  for (const { slug, contracts } of incidents) {
    const own = new Set(contracts.map(c => getAddress(c.address)))
    const given = new Set(grants.filter(g => own.has(g.contract)).map(g => `${pair(g.contract, g.collection)} ${g.wallet}`))
    if (!given.size) continue
    const covered = [...given].filter(g => kept.has(g.slice(0, 85))).length
    console.log(`${slug}: ${nfts.filter(n => own.has(n.contract)).length} collections, ${covered} of ${given.size} approvals covered (${((covered / given.size) * 100).toFixed(1)}%)`)
  }
}

if (process.argv[1] === import.meta.filename) await main()
