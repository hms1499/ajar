import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { alert } from '../../alerts/messages.ts'
import { exampleResult } from '../../example.ts'
import { liveDataset } from '../../live.ts'
import { External } from '../icons.tsx'
import { button, mono, page } from '../styles.ts'

export const metadata: Metadata = { title: 'Alerts on Telegram', description: 'A Telegram bot that writes to you only when a hacked contract can take tokens from your wallet. Free.' }

const MESSAGES = [
  ['A hacked contract can take your tokens', 'Which hack, which contract, on which chain, and what it can take. With a link to Revoke.cash and one to the evidence.'],
  ['A reminder', 'If the approval is still open after 24 and after 72 hours. Never more than two.'],
  ['The approval is gone', 'Once, after you revoked.'],
]
const COMMANDS = [['/list', 'Shows the wallets you watch'], ['/check', 'Reads them now'], ['/delete', 'Erases everything we store about you']]
const MADE_UP = '0x1234567890123456789012345678901234567890'

export default async function Page() {
  const bot = process.env.TELEGRAM_BOT_NAME
  if (!bot) notFound()
  const example = exampleResult(await liveDataset()).slice(0, 1)
  return (
    <main className={`${page} flex flex-col gap-10 py-9 sm:py-12`}>
      <div className="flex max-w-[62ch] flex-col items-start gap-3">
        <h1 className="text-title text-balance">Hear about the next hack on Telegram</h1>
        <p className="text-soft">Send our bot a wallet address. We check it every hour, and the bot writes only when a hacked contract can take tokens from it. Free, and you can stop at any time.</p>
        <a className={`${button.primary} my-2`} href={`https://t.me/${bot}`} target="_blank" rel="noopener noreferrer">Open Telegram<External /></a>
        <p className="text-quiet">Our only bot is @{bot}. It never asks you to connect a wallet, to sign, or for a seed phrase.</p>
      </div>
      <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
        <div className="flex min-w-0 flex-[999_1_min(520px,100%)] flex-col gap-9">
          <section>
            <h2 className="mb-2 text-heading">When it writes</h2>
            <ul className="border-t border-line">
              {MESSAGES.map(([when, what]) => (
                <li key={when} className="flex flex-col gap-1 border-b border-line py-3">
                  <h3 className="font-medium">{when}</h3>
                  <p className="max-w-[65ch] text-soft">{what}</p>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="mb-2 text-heading">What you can send it</h2>
            <ul className="border-t border-line">
              {COMMANDS.map(([command, what]) => <li key={command} className="flex gap-6 border-b border-line py-3"><span className={`${mono} w-16 leading-6`}>{command}</span>{what}</li>)}
            </ul>
            <p className="max-w-[65ch] pt-3.5 text-sm text-quiet">We store your chat, your wallets and what we sent. /delete, or blocking the bot, erases it.</p>
          </section>
        </div>
        {example.length > 0 && (
          <section className="min-w-0 flex-[1_1_min(400px,100%)]">
            <h2 className="mb-3 text-heading">What an alert looks like</h2>
            {/* From the code of the bot, so it can never differ from a real one. */}
            <p className="rounded-lg border border-line bg-surface p-5 text-sm wrap-anywhere whitespace-pre-line">{alert(MADE_UP, example).text}</p>
            <p className="pt-3 text-sm text-quiet">An example. The wallet is made up, the hack is real.</p>
          </section>
        )}
      </div>
    </main>
  )
}
