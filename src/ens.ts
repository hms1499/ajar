import { type Address, BaseError, ContractFunctionRevertedError, createPublicClient, http } from 'viem'
import { normalize } from 'viem/ens'
import { CHAINS } from './chains.ts'

export type Ask = (url: string, name: string) => Promise<Address | null>

// ccipRead is off: with it, the owner of a name could make our server open any address on the web.
const askEthereum: Ask = (url, name) =>
  createPublicClient({ chain: CHAINS[1].chain, ccipRead: false, transport: http(url, { timeout: 5_000, retryCount: 0 }) }).getEnsAddress({ name })

const OFFCHAIN_LOOKUP = '0x556f1830' // the error of EIP-3668: "ask this server instead"
function isOffchain(error: unknown): boolean {
  const reverted = error instanceof BaseError && error.walk(e => e instanceof ContractFunctionRevertedError)
  return reverted instanceof ContractFunctionRevertedError && reverted.signature === OFFCHAIN_LOOKUP
}

// The wallet a name points to. none: there is none. offchain: only a server of its owner knows. down: nobody answered.
export async function lookUp(input: string, ask = askEthereum): Promise<Address | 'none' | 'offchain' | 'down'> {
  let name: string
  try {
    name = normalize(input)
  } catch {
    return 'none' // such a name cannot exist
  }
  for (const url of [CHAINS[1].rpcUrl, CHAINS[1].fallbackUrl]) {
    try {
      return (await ask(url, name)) ?? 'none'
    } catch (error) {
      if (isOffchain(error)) return 'offchain'
    }
  }
  return 'down'
}
