import { isChainId } from '../../../chains.ts'
import { checkChain, liveReader } from '../../../check.ts'
import { liveDataset } from '../../../live.ts'
import { allow, callerOf, TOO_MANY } from '../../../rate-limit.ts'
import { countReadsLater } from '../../../status.ts'
import { toView } from '../../../view.ts'
import { INVALID_WALLET, parseWallet } from '../../../wallet.ts'

export const maxDuration = 30

const refuse = (status: number, error: string, headers?: HeadersInit) => Response.json({ error }, { status, headers })

export async function POST(request: Request) {
  if (!allow(callerOf(request))) return refuse(429, TOO_MANY, { 'retry-after': '60' })

  const body = await request.json().catch(() => null)
  const wallet = typeof body?.wallet === 'string' ? parseWallet(body.wallet) : null
  if (!wallet) return refuse(400, INVALID_WALLET)
  if (typeof body.chainId !== 'number' || !isChainId(body.chainId)) return refuse(400, 'That chain is not supported.')

  // No cache: a user who has just revoked must see the new state.
  const view = toView(wallet, await checkChain(wallet, body.chainId, await liveDataset(), liveReader))
  countReadsLater(view)
  return Response.json(view)
}
