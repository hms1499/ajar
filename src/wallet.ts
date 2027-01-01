import { type Address, getAddress, isAddress } from 'viem'

export const INVALID_WALLET =
  'That is not a wallet address. It should be 0x followed by 40 characters. If yours looks right, check it for a typo.'

// The strict check rejects a mixed-case address whose checksum is wrong, so a typo cannot check someone else's wallet.
// One in capitals only has no checksum, as one in small letters, but viem reads it as a wrong one.
export function parseWallet(input: string): Address | null {
  const text = input.trim().replace(/^0x[0-9A-F]{40}$|^0X[0-9A-F]{40}$/, a => a.toLowerCase())
  return isAddress(text) ? getAddress(text) : null
}
