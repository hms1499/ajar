import { isChainId } from '../../../chains.ts'
import { checkChain, liveReader } from '../../../check.ts'
import { liveDataset } from '../../../live.ts'
import { allow } from '../../../rate-limit.ts'
import { countReadsLater } from '../../../status.ts'
import { toView } from '../../../view.ts'
import { INVALID_WALLET, parseWallet } from '../../../wallet.ts'

export const maxDuration = 30

const refuse = (status: number, error: string, headers?: HeadersInit) => Response.json({ error }, { status, headers })

export async function POST(request: Request) {
  // shortcut: this header is only trustworthy behind a proxy that sets it, as Vercel does. Set it in the proxy when self-hosting.
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
  if (!allow(ip)) return refuse(429, 'Too many checks. Try again in a minute.', { 'retry-after': '60' })

  const body = await request.json().catch(() => null)
  const wallet = typeof body?.wallet === 'string' ? parseWallet(body.wallet) : null
  if (!wallet) return refuse(400, INVALID_WALLET)
  if (typeof body.chainId !== 'number' || !isChainId(body.chainId)) return refuse(400, 'That chain is not supported.')

  // No cache: a user who has just revoked must see the new state.
  const view = toView(wallet, await checkChain(wallet, body.chainId, await liveDataset(), liveReader))
  countReadsLater(view)
  return Response.json(view)
}
