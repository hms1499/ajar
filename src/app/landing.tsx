// What is there to be read on the home page, after the story (story/). It follows a story that is told in large words, so its headings are as large.
import type { ReactNode } from 'react'
import { REVOKE_NOTE } from '../view.ts'
import { Down } from './icons.tsx'
import { link } from './styles.ts'

export const MADE_UP = '0x1234567890123456789012345678901234567890'

export const Part = ({ id, title, text, children }: { id?: string; title: string; text: string; children: ReactNode }) => (
  <section id={id} className="flex min-w-0 flex-col gap-6">
    <div className="flex flex-col gap-4">
      <h2 className="text-display">{title}</h2>
      <p className="text-heading">{text}</p>
    </div>
    {children}
  </section>
)

// Read on https://revoke.cash and https://revoke.cash/premium on 31 December 2026. Look again before you change the date.
const ROWS = [
  ['Past hacks, on several chains', ['Free', 'on six chains'], ['$99', 'a year, or free one chain at a time']],
  ['Watching a wallet', ['Free', 'by message'], ['$199', 'a year, and it revokes for you']],
  ['Hacks not on the public list yet', ['Yes', 'after a proof and a review'], ['No', '']],
  ['All approvals, on 70+ networks', ['No', ''], ['Yes', '']],
  ['Revoking', ['No', 'we open Revoke.cash'], ['Yes', '']],
] as const

const Cell = ({ value: [big, small] }: { value: readonly [string, string] }) => (
  <td className="px-2 py-6 sm:px-3"><span className={`text-heading ${big === 'No' ? 'text-quiet' : ''}`}>{big}</span> <span className="text-sm text-quiet max-sm:block">{small}</span></td>
)

export const Compared = () => (
  <Part title="Ajar and Revoke.cash" text="Use Revoke.cash to clean up a wallet, and Ajar to hear about the next hack.">
    <table className="w-full border-b border-line text-left">
      <thead>
        <tr>{['', 'Ajar', 'Revoke.cash'].map(h => <th key={h} scope="col" className={`w-1/3 px-2 py-2 font-normal max-sm:text-sm sm:px-3 ${h === 'Ajar' ? 'text-brand' : ''}`}>{h || <span className="sr-only">What</span>}</th>)}</tr>
      </thead>
      <tbody>
        {ROWS.map(([what, ajar, revoke]) => (
          <tr key={what} className="border-t border-line align-baseline"><th scope="row" className="py-6 pr-3 font-normal sm:text-amount">{what}</th><Cell value={ajar} /><Cell value={revoke} /></tr>
        ))}
      </tbody>
    </table>
    <p className="text-sm text-quiet">Prices on 31 Dec 2026.</p>
  </Part>
)

export const Questions = ({ covers }: { covers: string }) => (
  <section id="questions" className="grid gap-x-12 gap-y-6 lg:grid-cols-[1fr_2fr]">
    <div className="flex flex-col gap-2">
      <h2 className="text-display">Questions</h2>
      <p className="text-soft">Something else? Ask us on <a className={link} href="https://github.com/hms1499/ajar/issues" target="_blank" rel="noopener noreferrer">GitHub</a>.</p>
    </div>
    <div className="border-t border-line">
      {[
        ['Is it safe to paste my address?', 'An address is public, and nobody can move tokens with it. We never ask you to connect, to sign, or for a seed phrase. To read your approvals we send the address to Bittensor Subnet 19, or to PublicNode if that does not answer. The page stores no wallet. The Telegram bot does, until you send /delete.'],
        ['Nothing was found. Is my wallet safe?', `Nobody can promise that. It means that no hacked contract we know about can take the tokens we checked. ${covers} An approval does not expire, so the next hack can still concern you.`],
        ['I hold none of that token now. Should I still revoke?', 'Yes. The approval stays open, so whatever you receive later can be taken.'],
        ['Is it enough to disconnect my wallet from the site?', 'No. Then the site no longer sees your address, but its contract can still move your tokens. Only a revoke ends that.'],
        ['How do I know that the page to revoke is real?', REVOKE_NOTE],
        ['Can Ajar get stolen tokens back?', 'No. A message can also come too late for the first theft. It helps against the next one, and protects what you receive later.'],
      ].map(([question, answer]) => (
        <details key={question} className="group/more border-b border-line">
          <summary className="flex cursor-pointer items-center justify-between gap-4 py-4 text-amount transition-colors duration-instant ease-hover hover:text-brand">{question}<Down /></summary>
          <p className="pb-4 text-soft">{answer}</p>
        </details>
      ))}
    </div>
  </section>
)
