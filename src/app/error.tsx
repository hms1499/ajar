'use client'
import { button, main } from './styles.ts'

// Next.js shows this in the place of a page that failed, under the header.
export default function Failed({ retry }: { retry: () => void }) {
  return (
    <main className={`${main} items-start`}>
      <div className="flex flex-col gap-3">
        <h1 className="text-title">We could not show this page</h1>
        <p className="text-soft">The fault is on our side, and it says nothing about your wallet. Try again in a minute.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={button.primary} onClick={() => retry()}>Try again</button>
        <a href="/" className={button.secondary}>Check a wallet</a>
      </div>
    </main>
  )
}
