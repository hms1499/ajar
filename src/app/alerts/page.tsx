import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { alert } from '../../alerts/messages.ts'
import { exampleResult } from '../../example.ts'
import { liveDataset } from '../../live.ts'
import { Arrow, External } from '../icons.tsx'
import { MADE_UP } from '../landing.tsx'
import { button, main, mono } from '../styles.ts'
import { Notice, Panel, Section } from '../ui.tsx'

export const metadata: Metadata = { title: 'Alerts on Telegram', description: 'A Telegram bot that writes to you only when a hacked contract can take tokens from your wallet. Free.' }

const MESSAGES = [
  ['A hacked contract can take your tokens', 'Which hack, which contract, on which chain, and what it can take. With a link to Revoke.cash and one to the evidence.'],
  ['A reminder', 'If the approval is still open after 24 and after 72 hours. Never more than two.'],
  ['The approval is gone', 'Once, after you revoked.'],
]
const COMMANDS = [['/list', 'Shows the wallets you watch'], ['/check', 'Reads them now'], ['/delete', 'Erases everything we store about you']]

export default async function Page() {
  const bot = process.env.TELEGRAM_BOT_NAME
  if (!bot) notFound()
  const example = exampleResult(await liveDataset()).slice(0, 1)
  return (
    <main className={main}>
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-title">Hear about the next hack on Telegram</h1>
        <p className="text-soft">Send our bot a wallet address. We check it every hour, and the bot writes only when a hacked contract can take tokens from it. Free, and you can stop at any time.</p>
        <a className={`${button.primary} my-2`} href={`https://t.me/${bot}`} target="_blank" rel="noopener noreferrer">Open Telegram<External /></a>
        <p className="text-quiet">Our only bot is @{bot}. It never asks you to connect a wallet, to sign, or for a seed phrase.</p>
      </div>
      <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
        <div className="flex min-w-0 flex-[999_1_min(520px,100%)] flex-col gap-8">
          <Section title="When it writes">
            <ul className="border-t border-line">
              {MESSAGES.map(([when, what]) => (
                <li key={when} className="flex flex-col gap-1 border-b border-line py-3">
                  <h3 className="font-medium">{when}</h3>
                  <p className="text-soft">{what}</p>
                </li>
              ))}
            </ul>
          </Section>
          <Section title="What you can send it">
            <ul className="border-t border-line">
              {COMMANDS.map(([command, what]) => <li key={command} className="flex items-baseline gap-6 border-b border-line py-3"><span className={`${mono} w-16`}>{command}</span>{what}</li>)}
            </ul>
            <p className="text-sm text-quiet">We store your chat, your wallets and what we sent. /delete, or blocking the bot, erases it.</p>
          </Section>
        </div>
        {example.length > 0 && (
          <Section title="What an alert looks like" className="flex-[1_1_min(420px,100%)]">
            {/* From the code of the bot, so it can never differ from a real one. */}
            <Panel><p className="text-sm wrap-anywhere whitespace-pre-line">{alert(MADE_UP, example).text}</p></Panel>
            <p className="text-sm text-quiet">An example. The wallet is made up, the hack is real.</p>
          </Section>
        )}
      </div>
      <Notice title="No Telegram?" action={<a href="/" className={button.secondary}>Check a wallet <Arrow /></a>}>
        You can check a wallet here at any time. It takes a few seconds, and we do not store the wallet.
      </Notice>
    </main>
  )
}
