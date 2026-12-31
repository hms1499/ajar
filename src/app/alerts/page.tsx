import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { alert } from '../../alerts/messages.ts'
import { exampleResult } from '../../example.ts'
import { liveDataset } from '../../live.ts'
import { Arrow, External } from '../icons.tsx'
import { MADE_UP } from '../landing.tsx'
import { button, chatButton, inset, label, main, mono } from '../styles.ts'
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
  const message = example.length > 0 ? alert(MADE_UP, example) : null
  return (
    <main className={main}>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:grid-rows-[auto_1fr]">
        <div className="flex flex-col items-start gap-3">
          <h1 className="text-title">Hear about the next hack on Telegram</h1>
          <p className="text-soft">Send our bot a wallet address. We check it every hour, and the bot writes only when a hacked contract can take tokens from it. Free, and you can stop at any time.</p>
          <a className={`${button.primary} my-2`} href={`https://t.me/${bot}`} target="_blank" rel="noopener noreferrer">Open Telegram<External /></a>
          <p className="text-soft">Our only bot is @{bot}. It never asks you to connect a wallet, to sign, or for a seed phrase.</p>
        </div>
        {message && (
          <figure className="flex flex-col gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            {/* From the code of the bot, so it can never differ from a real one. */}
            <Panel head={
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-ours font-medium text-on-ours">A</span>
                <div><p className="font-medium">Ajar</p><p className={label}>@{bot}</p></div>
              </div>
            }>
              <div className={`flex flex-col gap-4 py-5 ${inset}`}>
                <p className="text-sm wrap-anywhere whitespace-pre-line">{message.text}</p>
                <ul aria-label="Its buttons" className="flex flex-col gap-2">{message.buttons?.flat().map(b => <li key={b.text} className={chatButton}>{b.text}</li>)}</ul>
              </div>
            </Panel>
            <figcaption className={label}>An example. The wallet is made up, the hack is real.</figcaption>
          </figure>
        )}
        <div className="flex min-w-0 flex-col gap-8 lg:col-start-1">
          <Section title="When it writes">
            <ul className="border-t border-line">
              {MESSAGES.map(([when, what]) => (
                <li key={when} className="flex flex-col gap-1 border-b border-line py-3">
                  <h3 className="text-amount">{when}</h3>
                  <p className="text-soft">{what}</p>
                </li>
              ))}
            </ul>
          </Section>
          <Section title="What you can send it">
            <ul className="border-t border-line">
              {COMMANDS.map(([command, what]) => <li key={command} className="flex items-baseline gap-6 border-b border-line py-3"><span className={`${mono} w-16 shrink-0`}>{command}</span>{what}</li>)}
            </ul>
            <p className="text-sm text-quiet">We store your chat, your wallets and what we sent. /delete, or blocking the bot, erases it.</p>
          </Section>
        </div>
      </div>
      <Notice title="No Telegram?" action={<a href="/" className={button.secondary}>Check a wallet <Arrow /></a>}>
        You can check a wallet here at any time. It takes a few seconds, and we do not store the wallet.
      </Notice>
    </main>
  )
}
