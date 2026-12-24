import type { Chain } from 'viem'
import { arbitrum, base, bsc, mainnet } from 'viem/chains'

export type ChainId = 1 | 56 | 8453 | 42161

// Keyless Bittensor Subnet 19 (blockmachine) endpoints.
export const CHAINS: Record<ChainId, { name: string; rpcUrl: string; chain: Chain }> = {
  1: { name: 'Ethereum', rpcUrl: 'https://rpc-eth.blockmachine.io', chain: mainnet },
  56: { name: 'BNB Chain', rpcUrl: 'https://rpc-bsc.blockmachine.io', chain: bsc },
  8453: { name: 'Base', rpcUrl: 'https://rpc-base.blockmachine.io', chain: base },
  42161: { name: 'Arbitrum', rpcUrl: 'https://rpc-arbitrum.blockmachine.io', chain: arbitrum },
}

export const CHAIN_IDS = Object.keys(CHAINS).map(Number) as ChainId[]
export const isChainId = (id: number): id is ChainId => id in CHAINS
