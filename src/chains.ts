import type { Chain } from 'viem'
import { arbitrum, base, bsc, mainnet, optimism, polygon } from 'viem/chains'

export type ChainId = 1 | 10 | 56 | 137 | 8453 | 42161

// rpcUrl is a keyless Bittensor Subnet 19 (blockmachine) endpoint. fallbackUrl is a public RPC, used only for reads SN19 did not answer.
export const CHAINS: Record<ChainId, { name: string; rpcUrl: string; fallbackUrl: string; chain: Chain }> = {
  1: { name: 'Ethereum', rpcUrl: 'https://rpc-eth.blockmachine.io', fallbackUrl: 'https://ethereum-rpc.publicnode.com', chain: mainnet },
  10: { name: 'Optimism', rpcUrl: 'https://rpc-optimism.blockmachine.io', fallbackUrl: 'https://optimism-rpc.publicnode.com', chain: optimism },
  56: { name: 'BNB Chain', rpcUrl: 'https://rpc-bsc.blockmachine.io', fallbackUrl: 'https://bsc-rpc.publicnode.com', chain: bsc },
  137: { name: 'Polygon', rpcUrl: 'https://rpc-polygon.blockmachine.io', fallbackUrl: 'https://polygon-bor-rpc.publicnode.com', chain: polygon },
  8453: { name: 'Base', rpcUrl: 'https://rpc-base.blockmachine.io', fallbackUrl: 'https://base-rpc.publicnode.com', chain: base },
  42161: { name: 'Arbitrum', rpcUrl: 'https://rpc-arbitrum.blockmachine.io', fallbackUrl: 'https://arbitrum-one-rpc.publicnode.com', chain: arbitrum },
}

export const CHAIN_IDS = Object.keys(CHAINS).map(Number) as ChainId[]
export const isChainId = (id: number): id is ChainId => id in CHAINS

// Said wherever a result could be read as an all-clear for every chain.
export const OTHER_CHAINS = 'Ajar does not read other chains yet, such as Avalanche, Unichain and Fantom.'
