import { type Address, getAddress, isAddress } from 'viem'

export const INVALID_WALLET =
  'That is not a wallet address. It should be 0x followed by 40 characters. If yours looks right, check it for a typo.'

// The strict check rejects a mixed-case address whose checksum is wrong, so a typo cannot check someone else's wallet.
export function parseWallet(input: string): Address | null {
  const text = input.trim()
  return isAddress(text) ? getAddress(text) : null
}
