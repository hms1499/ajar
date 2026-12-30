import { type Address, bytesToHex, createPublicClient, http, parseAbi } from 'viem'
import { CHAIN_IDS, CHAINS, type ChainId } from './chains.ts'
import type { Dataset, Incident, Token } from './data.ts'

export type Call = { address: Address; functionName: 'allowance' | 'isApprovedForAll' | 'balanceOf'; args: readonly Address[] }
export type Read = { status: 'success'; result: bigint; backup?: true } | { status: 'failure' }
export type Reader = (chainId: ChainId, calls: Call[]) => Promise<Read[]>

export type Exposure = {
  chainId: ChainId
  incident: Incident
  contract: Address
  token: Token
  allowance: bigint // 1 for an NFT approval, which is all or nothing
  balance: bigint | null
}
export type ChainResult = {
  chainId: ChainId
  state: 'exposed' | 'clear' | 'unknown'
  exposures: Exposure[]
  checks: number
  failed: number
  backup: number // approvals answered by the public RPC instead of Subnet 19
}

// A thrown error or a missing answer is a failure, so it can never look like a zero.
async function readAll(read: Reader, chainId: ChainId, calls: Call[]): Promise<Read[]> {
  const answers = await read(chainId, calls).catch((): Read[] => [])
  return calls.map((_, i) => answers[i] ?? { status: 'failure' })
}

export const randomWallet = (): Address => bytesToHex(crypto.getRandomValues(new Uint8Array(20)))

export async function checkChain(wallet: Address, chainId: ChainId, data: Dataset, read: Reader): Promise<ChainResult> {
  const tokens = data.tokens.filter(t => t.chainId === chainId)
  const collections = Map.groupBy(data.nfts.filter(n => n.chainId === chainId), n => n.contract.toLowerCase())
  const nftsOf = (contract: Address): Token[] =>
    (collections.get(contract.toLowerCase()) ?? []).map(n => ({ chainId, address: n.address, symbol: n.name, decimals: 0, nft: true }))
  const pairs = data.incidents.flatMap(incident =>
    incident.contracts
      .filter(c => c.chainId === chainId)
      .flatMap(c => [...tokens, ...nftsOf(c.address)].map(token => ({ incident, contract: c.address, token }))),
  )
  const allowances = await readAll(
    read,
    chainId,
    pairs.map(p => ({ address: p.token.address, functionName: p.token.nft ? 'isApprovedForAll' : 'allowance', args: [wallet, p.contract] })),
  )
  const open = pairs.flatMap((p, i) => {
    const r = allowances[i]
    return r.status === 'success' && r.result > 0n ? [{ ...p, chainId, allowance: r.result }] : []
  })
  // Anyone can deploy a collection that says every wallet approved a hacked contract. A real one says no for a wallet that never existed.
  const nfts = open.filter(e => e.token.nft)
  const stranger = randomWallet()
  const details = open.length
    ? await readAll(read, chainId, [
        ...open.map(e => ({ address: e.token.address, functionName: 'balanceOf' as const, args: [wallet] })),
        ...nfts.map(e => ({ address: e.token.address, functionName: 'isApprovedForAll' as const, args: [stranger, e.contract] })),
      ])
    : []
  const fake = new Set(nfts.filter((_, i) => {
    const r = details[open.length + i]
    return r.status === 'success' && r.result > 0n
  }))
  const exposures = open.flatMap((e, i): Exposure[] => {
    const b = details[i]
    return fake.has(e) ? [] : [{ ...e, balance: b.status === 'success' ? b.result : null }]
  })
  const failed = allowances.filter(r => r.status === 'failure').length
  const backup = allowances.filter(r => r.status === 'success' && r.backup).length
  const state = exposures.length ? 'exposed' : failed || !pairs.length ? 'unknown' : 'clear'
  return { chainId, state, exposures, checks: pairs.length, failed, backup }
}

export const checkWallet = (wallet: Address, data: Dataset, read: Reader): Promise<ChainResult[]> =>
  Promise.all(CHAIN_IDS.map(id => checkChain(wallet, id, data, read)))

const REST = 30_000

// Asks the backup only for the reads the primary could not answer.
// A primary that answered nothing, when the backup could, is refusing or down. Asking again would cost about 2 seconds a check, so it rests.
export function withFallback(primary: Reader, backup: Reader): Reader {
  const restUntil = new Map<ChainId, number>()
  return async (chainId, calls) => {
    const resting = Date.now() < (restUntil.get(chainId) ?? 0)
    const answers = await readAll(resting ? async () => [] : primary, chainId, calls)
    const missing = calls.flatMap((_, i) => (answers[i].status === 'failure' ? [i] : []))
    if (!missing.length) return answers
    const retried = await readAll(backup, chainId, missing.map(i => calls[i]))
    if (!resting && missing.length === calls.length && retried.some(r => r.status === 'success')) restUntil.set(chainId, Date.now() + REST)
    missing.forEach((i, n) => {
      const r = retried[n]
      answers[i] = r.status === 'success' ? { ...r, backup: true } : r
    })
    return answers
  }
}

const abi = parseAbi([
  'function allowance(address owner, address spender) view returns (uint256)',
  'function isApprovedForAll(address owner, address operator) view returns (bool)',
  'function balanceOf(address owner) view returns (uint256)',
])

const rpcReader = (url: 'rpcUrl' | 'fallbackUrl', batchSize: number): Reader => async (chainId, calls) => {
  const { chain, [url]: endpoint } = CHAINS[chainId]
  const client = createPublicClient({ chain, transport: http(endpoint, { timeout: 8_000, retryCount: 0 }) })
  const results = await client.multicall({ contracts: calls.map(c => ({ ...c, abi })), allowFailure: true, batchSize })
  return results.map(r => (r.status === 'success' ? { status: 'success', result: BigInt(r.result as bigint | boolean) } : { status: 'failure' }))
}

// One approval call is 68 bytes, so these are 2,000 and 500 calls per request. SN19 rejects requests over 2 MB,
// and PublicNode on Polygon rejects answers over 100 kB, which is about 600 calls.
export const liveReader = withFallback(rpcReader('rpcUrl', 136_000), rpcReader('fallbackUrl', 34_000))
