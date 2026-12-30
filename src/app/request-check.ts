import type { Address } from 'viem'
import type { ChainId } from '../chains.ts'
import type { ChainView } from '../view.ts'

// Anything but a good answer is unknown, so a broken connection can never look like good news.
export async function requestCheck(wallet: Address, chainId: ChainId, signal: AbortSignal): Promise<ChainView> {
  const unknown: ChainView = { chainId, state: 'unknown', incomplete: true, reads: 0, backup: 0, exposures: [] }
  try {
    const res = await fetch('/api/check', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ wallet, chainId }),
      signal,
    })
    if (res.status === 429) return { ...unknown, limited: true }
    return res.ok ? await res.json() : unknown
  } catch {
    return unknown
  }
}
