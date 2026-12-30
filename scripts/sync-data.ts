// Rebuilds data/incidents.json and data/tokens.json from public sources.
import { writeFileSync } from 'node:fs'
import { type Address, createPublicClient, erc20Abi, getAddress, http, toEventSelector, toHex } from 'viem'
import { CHAIN_IDS, CHAINS, type ChainId, isChainId } from '../src/chains.ts'
import { loadDataset, type Token } from '../src/data.ts'
import { fetchList } from '../src/list.ts'

const TOKENS_PER_CHAIN = 50
const CORE_SYMBOLS = ['USDC', 'USDT', 'DAI', 'WETH', 'WBTC']
// Block ranges sized to stay under SN19's 20,000-log cap and viem's 10 MB response cap.
const APPROVAL_BLOCKS: Record<ChainId, number> = { 1: 200, 10: 1_000, 56: 120, 137: 200, 8453: 2_000, 42161: 5_000 }
// A quiet chain needs more than one moment. How many blocks ago each sample ends. SN19 has the logs of the last 10,000 blocks.
const SAMPLES = [0, 1_600, 3_200, 4_800]

// The approvals are a short sample, so a token missing from it is not a token nobody uses. A token we check now is never dropped:
// a wallet exposed through it would start to read as clear.
export function pickTokens(current: Token[], listed: Token[], approvals: Map<string, number>, limit: number): Token[] {
  const count = (t: Token) => approvals.get(t.address.toLowerCase()) ?? 0
  const isCore = (t: Token) => CORE_SYMBOLS.includes(t.symbol)
  const added = listed.filter(t => !current.some(c => c.address === t.address))
  const always = [...added.filter(isCore), ...current]
  const popular = added.filter(t => !isCore(t) && count(t) > 0).sort((a, b) => count(b) - count(a))
  return [...always, ...popular.slice(0, Math.max(0, limit - always.length))]
}

type Read<T> = { status: 'success'; result: T } | { status: 'failure' }

// A single broken token is dropped. Losing a core token, or all of them, means the read itself failed,
// and writing that list would make later checks miss real exposures.
export function workingTokens(chain: string, picked: Token[], decimals: Read<number>[], allowances: Read<unknown>[]): Token[] {
  const kept = picked.flatMap((t, i) => {
    const d = decimals[i]
    return d.status === 'success' && allowances[i].status === 'success' ? [{ ...t, decimals: d.result }] : []
  })
  if (!kept.length) throw new Error(`${chain}: could not read any token. Nothing was changed. Try again in a minute.`)
  const lost = picked.filter(t => CORE_SYMBOLS.includes(t.symbol) && !kept.some(k => k.address === t.address))
  if (lost.length) throw new Error(`${chain}: could not read ${lost.map(t => t.symbol).join(', ')}. Nothing was changed. Try again in a minute.`)
  return kept
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} for ${url}`)
  return res.json() as Promise<T>
}

const clientFor = (id: ChainId) =>
  createPublicClient({ chain: CHAINS[id].chain, transport: http(CHAINS[id].rpcUrl, { timeout: 20_000 }) })

async function countApprovals(id: ChainId) {
  const head = await clientFor(id).getBlockNumber()
  const counts = new Map<string, number>()
  for (const ago of SAMPLES) await countBefore(id, head - BigInt(ago), counts)
  return counts
}

async function countBefore(id: ChainId, end: bigint, counts: Map<string, number>) {
  const client = clientFor(id)
  const topic = toEventSelector('Approval(address,address,uint256)')
  for (let blocks = APPROVAL_BLOCKS[id]; blocks >= 1; blocks = Math.floor(blocks / 2)) {
    try {
      const logs = await client.request({
        method: 'eth_getLogs',
        params: [{ fromBlock: toHex(end - BigInt(blocks)), toBlock: toHex(end), topics: [topic] }],
      })
      // Three topics means ERC-20. NFT approvals use the same event with a fourth topic.
      for (const log of logs) {
        if (log.topics.length === 3) counts.set(log.address.toLowerCase(), (counts.get(log.address.toLowerCase()) ?? 0) + 1)
      }
      return
    } catch (error) {
      if (!/max results|exceeded the size limit/.test(String(error))) throw error
    }
  }
  throw new Error(`Too many approvals on ${CHAINS[id].name}`)
}

async function verifiedTokens(id: ChainId, listed: Token[]): Promise<Token[]> {
  const onChain = (t: Token) => t.chainId === id
  const picked = pickTokens(loadDataset().tokens.filter(onChain), listed.filter(onChain), await countApprovals(id), TOKENS_PER_CHAIN)
  const probe: Address = '0x000000000000000000000000000000000000dEaD'
  const client = clientFor(id)
  const [decimals, allowances] = await Promise.all([
    client.multicall({ contracts: picked.map(t => ({ address: t.address, abi: erc20Abi, functionName: 'decimals' as const })), batchSize: 136_000 }),
    client.multicall({
      contracts: picked.map(t => ({ address: t.address, abi: erc20Abi, functionName: 'allowance' as const, args: [probe, probe] as const })),
      batchSize: 136_000,
    }),
  ])
  return workingTokens(CHAINS[id].name, picked, decimals, allowances)
}

async function main() {
  const hackList = await fetchList()

  const list = await getJson<{ tokens: (Omit<Token, 'chainId'> & { chainId: number })[] }>('https://tokens.uniswap.org')
  const listed = list.tokens.flatMap(({ chainId, address, symbol, decimals }) =>
    isChainId(chainId) ? [{ chainId, address: getAddress(address), symbol, decimals }] : [],
  )
  const perChain = await Promise.all(CHAIN_IDS.map(id => verifiedTokens(id, listed)))

  const save = (file: string, value: unknown) =>
    writeFileSync(new URL(`../data/${file}`, import.meta.url), `${JSON.stringify(value, null, 1)}\n`)
  save('incidents.json', hackList)
  save('tokens.json', perChain.flat())
  console.log(`${hackList.incidents.length} incidents, skipped: ${hackList.skipped.join(', ') || 'none'}`)
  console.log('If there are new hacks, run `npm run sync:nfts` too. Until then their NFT approvals are not checked.')
  CHAIN_IDS.forEach((id, i) => console.log(`${CHAINS[id].name}: ${perChain[i].length} tokens, first: ${perChain[i].slice(0, 12).map(t => t.symbol).join(' ')}`))
}

if (process.argv[1] === import.meta.filename) await main()
