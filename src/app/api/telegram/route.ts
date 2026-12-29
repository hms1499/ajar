import { after } from 'next/server'
import { handle } from '../../../alerts/bot.ts'
import { webhookSecret } from '../../../alerts/telegram.ts'

export const maxDuration = 300 // the owner can ask for a proof, and that can wait for Subnet 19

export async function POST(request: Request) {
  const secret = webhookSecret()
  if (!secret || request.headers.get('x-telegram-bot-api-secret-token') !== secret) return Response.json({ error: 'Not allowed.' }, { status: 401 })
  const update = await request.json().catch(() => null)
  // Telegram repeats a message that is not answered soon, and a check takes seconds. So the answer comes first.
  after(() => handle(update))
  return Response.json({ ok: true })
}
