// Looks for proof on the chain that a contract named by Harnyx was used to empty wallets.
// Tried on 16 past hacks and 9 traps: it proves 5 hacks and no trap. No proof does not mean no hack.
import { type Address, createPublicClient, getAddress, type Hex, http, type Log, parseAbi, parseEventLogs, type RpcTransactionReceipt } from 'viem'
import { CHAINS, type ChainId } from '../chains.ts'
import { liveReader, randomWallet } from '../check.ts'
import { cleanName } from '../names.ts'
import type { Task } from './harnyx.ts'

export const MIN_WALLETS = 3
const MAX_TRANSACTIONS = 25
const MAX_READS = 20_000

const CHAIN_NAMES: Record<string, ChainId> = { ethereum: 1, optimism: 10, bnb: 56, polygon: 137, base: 8453, arbitrum: 42161 }

// Contracts that move tokens for many people as their normal work, so half of all wallets approved them. They can look like part of a drain.
// Checked on-chain on 29 and 30 December 2026.
const SENSITIVE = new Set([
  '0x000000000022d473030f116ddee9f6b43ac78ba3', // Permit2
  '0xc92e8bdf79f0507f65a392b0ab4667716bfe0110', // CoW Protocol vault relayer
  '0x1e0049783f008a0085193e00003d00cd54003c71', // OpenSea conduit
  '0x1111111254fb6c44bac0bed2854e76f90643097d', // 1inch v4, v5 and v6
  '0x1111111254eeb25477b68fb85ed929f73a960582',
  '0x111111125421ca6dc452d289314280a0f8842a65',
  '0xdef1c0ded9bec7f1a1670819833240f027b25eff', // 0x exchange proxy
  '0x216b4b4ba9f3e719726886d34a177484278bfcae', // ParaSwap transfer proxy
  '0x7a250d5630b4cf539739df2c5dacb4c659f2488d', // Uniswap V2, V3 and 02 routers
  '0xe592427a0aece92de3edee1f18e0157c05861564',
  '0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45',
  '0x2626664c2603336e57b271c5c0b26f421741e481',
  '0xb971ef87ede563556b2ed4b1c0b0019111dd85d2',
  '0x10ed43c718714eb63d5aa57b78b54704e256024e', // PancakeSwap routers
  '0x13f4ea83d0bd40e75c8222255bc855a974568dd4',
  '0xd9e1ce17f2641f24ae83637ab66a2cca9c378b9f', // SushiSwap routers
  '0x1b02da8cb0d097eb8d57a175b88c7d8b47997506',
  '0xa5e0829caced8ffdd4de3c43696c57f7d7a678ff', // QuickSwap routers
  '0xf5b509bb0909a69b1c207e495f687a596c168e12',
  '0xa062ae8a9c5e11aaa026fc2670b0d65ccc8b2858', // Velodrome routers
  '0x9c12939390052919af3155f41bf4160fd3666a6f',
])
export const isSensitive = (address: string) => SENSITIVE.has(address.toLowerCase())

export type Receipt = { hash: Hex; from: Address; time: Date; logs: Log[] }
type Pair = { token: Address; owner: Address; spender: Address; nft: boolean }
export type ChainReader = {
  // null: this chain does not have the transaction. A read that was refused throws, so it never looks like "no proof".
  receipt(chainId: ChainId, hash: Hex): Promise<Receipt | null>
  approved(chainId: ChainId, pairs: Pair[]): Promise<(boolean | null)[]> // null: could not be read
  names(chainId: ChainId, tokens: { address: Address; nft: boolean }[]): Promise<{ symbol: string; decimals: number }[]>
}
type On = { chainId: ChainId }
export type NamedContract = On & { address: Address }
export type Evidence = {
  date: string
  wallets: number
  contracts: (NamedContract & { wallets: number })[]
  tokens: (On & { address: Address; symbol: string; decimals: number; nft: boolean; wallets: number; amount: string })[] // amount in the smallest unit
  transactions: (On & { hash: Hex })[]
}

const abi = parseAbi([
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'event Approval(address indexed owner, address indexed spender, uint256 value)',
  'event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value)',
  'event TransferBatch(address indexed operator, address indexed from, address indexed to, uint256[] ids, uint256[] values)',
])
const abi721 = parseAbi(['event Transfer(address indexed from, address indexed to, uint256 indexed id)'])

export const txHashes = (task: Task, first: string[]): Hex[] => {
  const text = [...first, ...(task.citations ?? []).flatMap(c => (c ? [c.url, ...c.excerpts] : [])), task.note ?? ''].join('\n').toLowerCase()
  return [...new Set(text.match(/0x[0-9a-f]{64}(?![0-9a-f])/g) as Hex[] | null)].slice(0, MAX_TRANSACTIONS)
}

type Move = { token: Address; owner: Address; nft: boolean; amount: bigint; hash: Hex }

// What left a wallet in a transaction that somebody else sent. In normal use, people send their own.
function movedByOthers({ hash, from, logs }: Receipt): Move[] {
  const erc20 = parseEventLogs({ abi, eventName: 'Transfer', logs }).map(l => ({ token: l.address, owner: l.args.from, nft: false, amount: l.args.value }))
  const erc721 = parseEventLogs({ abi: abi721, logs }).map(l => ({ token: l.address, owner: l.args.from, nft: true, amount: 1n }))
  const erc1155 = parseEventLogs({ abi, eventName: ['TransferSingle', 'TransferBatch'], logs }).map(l => ({ token: l.address, owner: l.args.from, nft: true, amount: 1n }))
  return [...erc20, ...erc721, ...erc1155]
    .filter(m => m.amount > 0n && BigInt(m.owner) !== 0n && m.owner.toLowerCase() !== from.toLowerCase())
    .map(m => ({ ...m, hash }))
}

const lower = (...parts: string[]) => parts.join(' ').toLowerCase()
const wallets = (moves: Move[]) => new Set(moves.map(m => m.owner.toLowerCase())).size

// The contracts Harnyx names on our six chains, each once. None when it says that this is not an approval hack.
export function namedContracts(task: Task): NamedContract[] {
  if (task.output?.is_approval_incident !== true) return []
  const named = task.output.contracts.flatMap(c => (CHAIN_NAMES[c.chain] && /^0x[0-9a-f]{40}$/i.test(c.address) ? [{ chainId: CHAIN_NAMES[c.chain], address: getAddress(c.address.toLowerCase()) }] : []))
  return [...new Map(named.map(c => [`${c.chainId}${c.address}`, c])).values()]
}

export async function prove(named: NamedContract[], hashes: Hex[], chains: ChainReader): Promise<Evidence | null> {
  const parts = []
  for (const [chainId, contracts] of Map.groupBy(named, c => c.chainId)) {
    const part = await proveOn(chainId, contracts.map(c => c.address), hashes, chains)
    if (part) parts.push(part)
  }
  if (!parts.length) return null
  return {
    date: new Date(Math.min(...parts.map(p => Number(p.time)))).toISOString().slice(0, 10),
    wallets: wallets(parts.flatMap(p => p.taken)),
    contracts: parts.flatMap(p => p.contracts),
    tokens: parts.flatMap(p => p.tokens),
    transactions: parts.flatMap(p => p.transactions),
  }
}

async function proveOn(chainId: ChainId, suspects: Address[], hashes: Hex[], chains: ChainReader) {
  const receipts: Receipt[] = []
  for (const hash of hashes) {
    const receipt = await chains.receipt(chainId, hash)
    if (receipt) receipts.push(receipt)
  }
  const self = new Set(suspects.map(s => s.toLowerCase()))
  const seen = receipts.flatMap(movedByOthers).filter(m => !self.has(m.owner.toLowerCase()))
  if (wallets(seen) < MIN_WALLETS) return null

  // shortcut: a drain with more wallets and tokens than this is counted in part, which is still far more than the three we need.
  const pairs = [...new Map(seen.map(m => [lower(m.token, m.owner), m])).values()].slice(0, Math.floor(MAX_READS / suspects.length))
  // A wallet that never existed approved nothing. A token that says otherwise says yes to everyone, and would make every wallet on the site look exposed.
  const stranger = randomWallet()
  const strangers = [...new Map(pairs.map(p => [p.token.toLowerCase(), { ...p, owner: stranger }])).values()]
  const asked = suspects.flatMap(spender => [...strangers, ...pairs].map(({ token, owner, nft }) => ({ token, owner, spender, nft })))
  const answers = (await chains.approved(chainId, asked)).map((yes, i) => ({ ...asked[i], yes }))

  const usable = new Set<string>()
  const byToken = Map.groupBy(answers, a => a.token.toLowerCase())
  for (const [token, given] of byToken) {
    const missing = given.filter(a => a.yes === null).length
    // A token that never answers has no approvals we could check. One that answers sometimes was cut off, and so was everything when nothing answers.
    if (missing && (missing < given.length || answers.every(a => a.yes === null))) throw new Error('Some approvals could not be read.')
    if (!missing && !given.some(a => a.owner === stranger && a.yes)) usable.add(token)
  }
  const moves = seen.filter(m => usable.has(m.token.toLowerCase()))
  const logged = receipts.flatMap(r => parseEventLogs({ abi, eventName: 'Approval', logs: r.logs })).map(a => lower(a.address, a.args.owner, a.args.spender))
  const approved = new Set([...logged, ...answers.filter(a => a.yes).map(a => lower(a.token, a.owner, a.spender))])

  const through = (spender: Address) => moves.filter(m => approved.has(lower(m.token, m.owner, spender)))
  const contracts = suspects
    .map(address => ({ chainId, address, wallets: wallets(through(address)) }))
    .filter(c => c.wallets >= MIN_WALLETS)
    .sort((a, b) => b.wallets - a.wallets)
  if (!contracts.length) return null

  const taken = [...new Set(contracts.flatMap(c => through(c.address)))]
  const all = [...Map.groupBy(taken, m => m.token.toLowerCase()).values()]
    .map(m => ({ chainId, address: getAddress(m[0].token), nft: m[0].nft, wallets: wallets(m), amount: String(m.reduce((sum, x) => sum + x.amount, 0n)) }))
    .sort((a, b) => b.wallets - a.wallets)
  // Without any token, the site could not see who is exposed.
  const many = all.filter(t => t.wallets >= MIN_WALLETS)
  const tokens = many.length ? many : all
  const names = await chains.names(chainId, tokens)

  const used = receipts.filter(r => taken.some(m => m.hash === r.hash)).sort((a, b) => Number(a.time) - Number(b.time))
  return { time: used[0].time, taken, contracts, tokens: tokens.map((t, i) => ({ ...t, ...names[i] })), transactions: used.map(({ hash }) => ({ chainId, hash })) }
}

const sleep = (ms: number) => new Promise(done => setTimeout(done, ms))

// Old transactions come from Subnet 19 only: PublicNode does not serve them. Without a key it allows 60 requests a minute, so a refusal is waited out,
// unless that takes longer than `until`.
async function subnet19<T>(until: number, chainId: ChainId, method: string, params: unknown[]): Promise<T | null> {
  for (let tries = 1; ; tries++) {
    const res = await fetch(CHAINS[chainId].rpcUrl, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: AbortSignal.timeout(20_000),
    })
    const answer = await res.json().catch(() => null)
    if (answer && 'result' in answer) return answer.result
    const wait = answer?.error?.data?.retry_after_ms
    if (typeof wait !== 'number' || tries === 3 || Date.now() + wait > until) throw new Error(`Subnet 19 did not answer ${method}: ${answer?.error?.message ?? res.status}`)
    await sleep(Math.min(wait, 60_000) + 500)
  }
}

const erc20 = parseAbi(['function symbol() view returns (string)', 'function name() view returns (string)', 'function decimals() view returns (uint8)'])

// Subnet 19 gives every log the time of its block. The block itself can be too old to ask for.
export function toReceipt(hash: Hex, r: RpcTransactionReceipt): Receipt | null {
  if (r.status !== '0x1' || !r.logs.length) return null
  const { blockTimestamp } = r.logs[0] as { blockTimestamp?: Hex }
  if (!blockTimestamp) throw new Error('A transaction came without its time.')
  return { hash, from: r.from, time: new Date(Number(blockTimestamp) * 1000), logs: r.logs as unknown as Log[] }
}

export const liveChains = (until: number): ChainReader => ({
  async receipt(chainId, hash) {
    const r = await subnet19<RpcTransactionReceipt>(until, chainId, 'eth_getTransactionReceipt', [hash])
    return r && toReceipt(hash, r)
  },
  async approved(chainId, pairs) {
    const reads = await liveReader(chainId, pairs.map(p => ({ address: p.token, functionName: p.nft ? 'isApprovedForAll' as const : 'allowance' as const, args: [p.owner, p.spender] })))
    return reads.map(r => (r.status === 'success' ? r.result > 0n : null))
  },
  async names(chainId, tokens) {
    const { chain, fallbackUrl } = CHAINS[chainId]
    const client = createPublicClient({ chain, transport: http(fallbackUrl, { timeout: 10_000 }) })
    const read = await client.multicall({ contracts: tokens.flatMap(({ address, nft }) => [{ address, abi: erc20, functionName: nft ? 'name' as const : 'symbol' as const }, { address, abi: erc20, functionName: 'decimals' as const }]) })
    return tokens.map(({ address, nft }, i) => {
      const [name, decimals] = [read[i * 2], read[i * 2 + 1]]
      // A wrong number of decimals would show a wrong amount, so a token without them stops the proof.
      if (!nft && decimals.status === 'failure') throw new Error(`The decimals of ${address} could not be read.`)
      return { symbol: cleanName(name.status === 'success' ? String(name.result) : '', address), decimals: nft ? 0 : Number(decimals.result) }
    })
  },
})
