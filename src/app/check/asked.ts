import type { Address } from 'viem'
import { parseWallet } from '../../wallet.ts'

// What the address of a result asks for. The wallet stands after #, because a browser never sends that part to a server.
export function asked(hash: string): Address | 'example' | 'invalid' | null {
  const what = hash.slice(1)
  if (!what) return null
  return what === 'example' ? what : (parseWallet(what) ?? 'invalid')
}
