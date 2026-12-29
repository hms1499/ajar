// Connects the bot to the site. Usage: npm run telegram:setup -- https://your-site
import { MAX_WALLETS } from '../src/alerts/subscriptions.ts'
import { SITE } from '../src/alerts/messages.ts'
import { callTelegram, webhookSecret } from '../src/alerts/telegram.ts'

const url = `${process.argv[2] ?? SITE}/api/telegram`
const { username } = await callTelegram('getMe')
await callTelegram('setMyName', { name: 'Ajar' })
await callTelegram('setMyCommands', {
  commands: [
    { command: 'list', description: `Your wallets, at most ${MAX_WALLETS}` },
    { command: 'check', description: 'Check your wallets now' },
    { command: 'remove', description: 'Stop watching a wallet' },
    { command: 'delete', description: 'Erase everything we store about you' },
  ],
})
await callTelegram('setMyShortDescription', { short_description: 'Tells you when a hacked contract can take tokens from your wallet. Free, no wallet connection.' })
await callTelegram('setMyDescription', { description: 'Send me a wallet address. I write when a hacked contract can take tokens from it, and when the approval is gone.\n\nI never ask you to connect a wallet, sign anything, or share a seed phrase or private key.' })
await callTelegram('setWebhook', { url, secret_token: webhookSecret(), allowed_updates: ['message', 'my_chat_member', 'callback_query'] })
const { url: active, last_error_message: problem } = await callTelegram('getWebhookInfo')
console.log(`@${username} now sends its messages to ${active}${problem ? `, last problem: ${problem}` : ''}`)
console.log(`Set TELEGRAM_BOT_NAME to ${username} on the server, so the web page shows the button.`)
