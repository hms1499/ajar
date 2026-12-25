// Rebuilds data/incidents.json and data/tokens.json from public sources.
import { writeFileSync } from 'node:fs'
import { type Address, createPublicClient, erc20Abi, getAddress, http, toEventSelector, toHex } from 'viem'
import { CHAIN_IDS, CHAINS, type ChainId, isChainId } from '../src/chains.ts'
import type { Incident, Token } from '../src/data.ts'

export type RawExploit = {
  name: string
  date: string
  fixed?: boolean
  description?: string
  amount: number
  metaArticleUrls?: string[]
  addresses: { chainId: number; address: string }[]
}

const MAX_CONTRACTS = 500
const TOKENS_PER_CHAIN = 50
const CORE_SYMBOLS = ['USDC', 'USDT', 'DAI', 'WETH', 'WBTC']
// Block ranges sized to stay under SN19's 20,000-log cap and viem's 10 MB response cap.
const APPROVAL_BLOCKS: Record<ChainId, number> = { 1: 200, 56: 120, 8453: 2_000, 42161: 5_000 }

const isHttps = (url: string) => URL.parse(url)?.protocol === 'https:'

export function toIncidents(files: { slug: string; raw: RawExploit }[]) {
  const incidents: Incident[] = []
  const skipped: string[] = []
  for (const { slug, raw } of files) {
    if (raw.fixed) continue
    const contracts = raw.addresses.flatMap(({ chainId, address }) =>
      isChainId(chainId) ? [{ chainId, address: getAddress(address) }] : [],
    )
    if (contracts.length > MAX_CONTRACTS) skipped.push(slug)
    else if (contracts.length) {
      const sources = (raw.metaArticleUrls ?? []).filter(isHttps)
      incidents.push({ slug, name: raw.name, date: raw.date, description: raw.description ?? '', stolen: raw.amount, sources, contracts })
    }
  }
  return { incidents, skipped }
}

export function pickTokens(listed: Token[], approvals: Map<string, number>, limit: number): Token[] {
  const count = (t: Token) => approvals.get(t.address.toLowerCase()) ?? 0
  const isCore = (t: Token) => CORE_SYMBOLS.includes(t.symbol)
  return listed
    .filter(t => isCore(t) || count(t) > 0)
    .sort((a, b) => Number(isCore(b)) - Number(isCore(a)) || count(b) - count(a))
    .slice(0, limit)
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
  const client = clientFor(id)
  const head = await client.getBlockNumber()
  const topic = toEventSelector('Approval(address,address,uint256)')
  for (let blocks = APPROVAL_BLOCKS[id]; blocks >= 1; blocks = Math.floor(blocks / 2)) {
    try {
      const logs = await client.request({
        method: 'eth_getLogs',
        params: [{ fromBlock: toHex(head - BigInt(blocks)), toBlock: toHex(head), topics: [topic] }],
      })
      const counts = new Map<string, number>()
      // Three topics means ERC-20. NFT approvals use the same event with a fourth topic.
      for (const log of logs) {
        if (log.topics.length === 3) counts.set(log.address.toLowerCase(), (counts.get(log.address.toLowerCase()) ?? 0) + 1)
      }
      return counts
    } catch (error) {
      if (!/max results|exceeded the size limit/.test(String(error))) throw error
    }
  }
  throw new Error(`Too many approvals on ${CHAINS[id].name}`)
}

async function verifiedTokens(id: ChainId, listed: Token[]): Promise<Token[]> {
  const picked = pickTokens(listed.filter(t => t.chainId === id), await countApprovals(id), TOKENS_PER_CHAIN)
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
  const { sha, commit } = await getJson<{ sha: string; commit: { committer: { date: string } } }>('https://api.github.com/repos/RevokeCash/approval-exploit-list/commits/main')
  const root = `https://raw.githubusercontent.com/RevokeCash/approval-exploit-list/${sha}`
  const slugs = await getJson<string[]>(`${root}/index.json`)
  const files = await Promise.all(
    slugs.map(async slug => ({ slug, raw: await getJson<RawExploit>(`${root}/exploits/${slug}.json`) })),
  )
  const { incidents, skipped } = toIncidents(files)

  const list = await getJson<{ tokens: (Omit<Token, 'chainId'> & { chainId: number })[] }>('https://tokens.uniswap.org')
  const listed = list.tokens.flatMap(({ chainId, address, symbol, decimals }) =>
    isChainId(chainId) ? [{ chainId, address: getAddress(address), symbol, decimals }] : [],
  )
  const perChain = await Promise.all(CHAIN_IDS.map(id => verifiedTokens(id, listed)))

  const save = (file: string, value: unknown) =>
    writeFileSync(new URL(`../data/${file}`, import.meta.url), `${JSON.stringify(value, null, 1)}\n`)
  save('incidents.json', { sourceCommit: sha, listDate: commit.committer.date.slice(0, 10), incidents, skipped })
  save('tokens.json', perChain.flat())
  console.log(`${incidents.length} incidents, skipped: ${skipped.join(', ') || 'none'}`)
  console.log('If there are new hacks, run `npm run sync:nfts` too. Until then their NFT approvals are not checked.')
  CHAIN_IDS.forEach((id, i) => console.log(`${CHAINS[id].name}: ${perChain[i].length} tokens, first: ${perChain[i].slice(0, 12).map(t => t.symbol).join(' ')}`))
}

if (process.argv[1] === import.meta.filename) await main()
