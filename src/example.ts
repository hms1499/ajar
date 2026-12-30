// What a result looks like, for a visitor without a wallet at hand. The hacks are real. The wallet and its balances are made up,
// because pointing at a real wallet that is still exposed would not be fair to its owner.
import { maxUint256, zeroAddress } from 'viem'
import type { ChainId } from './chains.ts'
import type { Dataset } from './data.ts'
import { type ExposureView, viewExposure } from './view.ts'

const PARTS = [
  { slug: 'pooltogether', chainId: 1, symbol: 'USDC', held: 1250n }, // can be taken now
  { slug: 'butter-network', chainId: 56, symbol: 'USDT', held: 0n }, // only what comes later
] as const

export const exampleResult = ({ incidents, tokens }: Dataset): (ExposureView & { chainId: ChainId })[] =>
  PARTS.flatMap(({ slug, chainId, symbol, held }) => {
    const incident = incidents.find(i => i.slug === slug)
    const contract = incident?.contracts.find(c => c.chainId === chainId)?.address
    const token = tokens.find(t => t.chainId === chainId && t.symbol === symbol)
    if (!incident || !contract || !token) return []
    const view = viewExposure(zeroAddress, { chainId, incident, contract, token, allowance: maxUint256, balance: held * 10n ** BigInt(token.decimals) })
    return [{ ...view, chainId, revokeUrl: 'https://revoke.cash/' }]
  })
