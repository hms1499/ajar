import type { Address } from 'viem'
import { shortAddress } from './report.ts'

const MAX_NAME = 40

// Tokens and collections choose their own names, so a name is untrusted text shown next to a "Revoke" button.
export function cleanName(name: string, address: Address): string {
  const plain = name.normalize('NFKC').replaceAll('。', '.').replace(/\s/g, ' ').replace(/\p{C}/gu, '').replace(/ +/g, ' ').trim()
  if (!plain || /:\/\/|[\p{L}\p{N}]\.\p{L}{2,}/u.test(plain)) return shortAddress(address)
  const letters = [...plain]
  return letters.length > MAX_NAME ? `${letters.slice(0, MAX_NAME - 1).join('')}…` : plain
}
