// Reproduces the finding behind this project from live chain data.
import { type Address, createPublicClient, erc20Abi, http, parseEventLogs } from 'viem'
import { CHAINS } from '../src/chains.ts'
import { type Call, checkWallet, sn19Reader } from '../src/check.ts'
import { loadDataset } from '../src/data.ts'
import { formatReport } from '../src/report.ts'

export type TransferLog = { address: Address; args: { from: Address; to: Address; value: bigint } }

const DRAIN_TX = '0x93373cfa8ae9908176cb2509ccd481abd9601a6eb50a478ef332c3eda5778688'

export function drainedFrom(logs: TransferLog[]): { token: Address; receiver: Address; senders: Address[] } {
  const groups = new Map<string, { token: Address; receiver: Address; senders: Set<Address> }>()
  for (const { address: token, args } of logs) {
    const key = `${token}|${args.to}`
    const group = groups.get(key) ?? { token, receiver: args.to, senders: new Set<Address>() }
    group.senders.add(args.from)
    groups.set(key, group)
  }
  const [top] = [...groups.values()].sort((a, b) => b.senders.size - a.senders.size)
  return { ...top, senders: [...top.senders] }
}

async function main() {
  const data = loadDataset()
  const contracts = data.incidents.find(i => i.slug === 'pooltogether')!.contracts.map(c => c.address)
  const client = createPublicClient({ chain: CHAINS[1].chain, transport: http(CHAINS[1].rpcUrl, { timeout: 20_000 }) })

  const receipt = await client.getTransactionReceipt({ hash: DRAIN_TX }).catch(() => null)
  if (!receipt) {
    console.error('The demo transaction could not be read from Subnet 19. Try again in a minute.')
    process.exitCode = 2
    return
  }
  const { token, senders } = drainedFrom(parseEventLogs({ abi: erc20Abi, eventName: 'Transfer', logs: receipt.logs }))
  const calls = senders.flatMap(wallet =>
    contracts.map((contract): Call => ({ address: token, functionName: 'allowance', args: [wallet, contract] })),
  )
  const reads = await sn19Reader(1, calls).catch(() => [])
  if (reads.length !== calls.length || reads.some(r => r.status === 'failure')) {
    console.error('Some approvals could not be read from Subnet 19. Try again in a minute.')
    process.exitCode = 2
    return
  }
  const exposed = senders.filter(wallet => calls.some((c, i) => c.args[0] === wallet && (reads[i] as { result: bigint }).result > 0n))

  console.log(`In the PoolTogether hack on 15 December 2026, one transaction moved USDC from ${senders.length} addresses to a single receiver.`)
  console.log(`Right now, ${exposed.length} of them still allow a hacked contract to take their USDC.`)
  console.log(`Transaction: https://etherscan.io/tx/${DRAIN_TX}\n`)
  if (!exposed.length) return

  console.log('One of those wallets, checked against every incident on the list:\n')
  console.log(formatReport(exposed[0], await checkWallet(exposed[0], data, sn19Reader), data, { maskWallet: true }))
}

if (process.argv[1] === import.meta.filename) await main()
