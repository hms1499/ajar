import { createHash } from 'node:crypto'

export type Button = { text: string; url: string } | { text: string; callback_data: string }
export type Message = { text: string; buttons?: Button[][] }

// The person blocked the bot or deleted the account. Nothing can be sent to this chat any more.
export class Blocked extends Error {}

// Telegram sends this with every update, so nobody else can speak for it. Made from the token, so there is no second secret to keep.
export function webhookSecret(): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN
  return token ? createHash('sha256').update(token).digest('hex') : null
}

export async function callTelegram(method: string, body: object = {}): Promise<any> {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is not set.')
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  })
  const answer = await res.json().catch(() => null)
  if (answer?.ok) return answer.result
  if (res.status === 403) throw new Blocked(answer?.description)
  throw new Error(`Telegram answered ${res.status}: ${answer?.description ?? 'no reason given'}`)
}

// Plain text: a name with odd characters cannot break or fake the formatting.
export const send = (chatId: string, { text, buttons }: Message) =>
  callTelegram('sendMessage', { chat_id: chatId, text, link_preview_options: { is_disabled: true }, ...(buttons?.length && { reply_markup: { inline_keyboard: buttons } }) })
