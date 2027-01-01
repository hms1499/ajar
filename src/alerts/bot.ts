// Answers what people write to the bot.
import { CHAIN_IDS } from '../chains.ts'
import { type Db, withDb } from '../db.ts'
import { hackOf } from '../hacks.ts'
import { liveDataset } from '../live.ts'
import { allow } from '../rate-limit.ts'
import { shortAddress } from '../report.ts'
import { INVALID_WALLET, parseWallet } from '../wallet.ts'
import { full, hacked, list, removeCommand, welcome } from './messages.ts'
import { decide, isOwner, proveAgain, tellOwner } from './review.ts'
import { erase, MAX_TOTAL, MAX_WALLETS, remove, subscribe, tellStatus, wallets } from './subscriptions.ts'
import { Blocked, callTelegram, type Message, send } from './telegram.ts'

const MESSAGES = 20 // from one person in a minute

type Chat = { id: number; type: string }
type Update = {
  message?: { chat: Chat; text?: unknown }
  my_chat_member?: { chat: Chat; new_chat_member: { status: string } }
  callback_query?: { id: string; from: { id: number }; data?: string; message?: { message_id: number; chat: Chat } }
} | null

export async function handle(update: Update): Promise<void> {
  const member = update?.my_chat_member
  if (member?.new_chat_member.status === 'kicked') await withDb(db => erase(db, String(member.chat.id)))
  const tap = update?.callback_query
  if (tap) {
    const text = await press(tap).catch(error => {
      console.error('A button did not work.', error)
      return 'Something went wrong. Please tap again.'
    })
    await callTelegram('answerCallbackQuery', { callback_query_id: tap.id, text })
  }
  const message = update?.message
  // In a group, everyone would see whose wallet it is.
  if (message?.chat.type !== 'private' || typeof message.text !== 'string') return
  const chatId = String(message.chat.id)
  const text = message.text.trim()
  if (!allow(`messages:${chatId}`, Date.now(), MESSAGES)) {
    // Said once a minute, because it can be a /delete that we drop here.
    if (allow(`flood:${chatId}`, Date.now(), 1)) await send(chatId, { text: 'Too many messages. I did not read the last one. Try again in a minute.' }).catch(() => {})
    return
  }
  await withDb(async db => {
    try {
      const reply = await answer(db, chatId, text)
      if (reply) await send(chatId, reply)
    } catch (error) {
      if (error instanceof Blocked) return void (await erase(db, chatId))
      console.error('A Telegram message could not be answered.', error)
      await send(chatId, { text: 'Something went wrong. Please try again in a minute.' }).catch(() => {})
    }
  })
}

// Only the owner gets messages with such buttons, but anyone could send us their data.
async function press({ from, data = '', message }: NonNullable<NonNullable<Update>['callback_query']>): Promise<string> {
  if (!isOwner(from.id) || !message) return 'Only the owner can decide this.'
  return withDb(db => decide(db, String(message.chat.id), message.message_id, data))
}

async function answer(db: Db, chatId: string, text: string): Promise<Message | undefined> {
  const [command, argument] = text.split(/\s+/)
  if (command === '/id') return { text: `Your chat id is ${chatId}.` }
  if (command === '/proof' && isOwner(chatId)) return proveAgain(db, text)

  const mine = await wallets(db, chatId)
  const overview = mine.length ? list(mine, MAX_WALLETS) : welcome

  if (command === '/delete') {
    await erase(db, chatId)
    return { text: 'Everything about you is erased. I will not write again, unless you send me a wallet.' }
  }
  if (command.startsWith('/remove_')) {
    const wallet = mine.find(w => removeCommand(w) === command)
    if (!wallet) return { text: 'You do not watch this wallet.' }
    await remove(db, chatId, wallet)
    return { text: `Removed. I no longer watch ${shortAddress(wallet)}.` }
  }
  if (command === '/check' && mine.length) {
    for (const wallet of mine) if (!(await tell(db, chatId, wallet, false))) return TOO_MANY
    return
  }
  if (command.startsWith('/') && !(command === '/start' && argument)) return overview

  const wallet = parseWallet(command === '/start' ? argument : text)
  if (!wallet) return { text: INVALID_WALLET }
  const hack = hackOf((await liveDataset()).incidents, wallet)
  if (hack) return hacked(hack)
  const place = await subscribe(db, chatId, wallet)
  if (place === 'chat') return { text: `You can watch at most ${MAX_WALLETS} wallets. /list shows them, with a command to remove one.` }
  if (place === 'full') return full(wallet)
  if (place === 'last') await tellOwner({ text: `The bot is full: it watches ${MAX_TOTAL} wallets, and turns new ones away.` })
  return (await tell(db, chatId, wallet, true)) ? undefined : TOO_MANY
}

const TOO_MANY: Message = { text: 'Too many checks. Try again in a minute.' }

async function tell(db: Db, chatId: string, wallet: Parameters<typeof tellStatus>[3], isNew: boolean): Promise<boolean> {
  // One wallet is six requests, as on the web page.
  if (!CHAIN_IDS.every(() => allow(`telegram:${chatId}`))) return false
  await callTelegram('sendChatAction', { chat_id: chatId, action: 'typing' })
  await tellStatus(db, await liveDataset(), chatId, wallet, isNew)
  return true
}
