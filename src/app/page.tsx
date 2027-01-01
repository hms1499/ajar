import { alert } from '../alerts/messages.ts'
import { coverage } from '../data.ts'
import { exampleResult } from '../example.ts'
import { toHacks } from '../hacks.ts'
import { liveDataset } from '../live.ts'
import { Down } from './icons.tsx'
import { Compared, MADE_UP, Questions } from './landing.tsx'
import { FoundVelo } from './story/found.tsx'
import { Play, ShelfStory } from './story/shelf-story.tsx'
import { Yours } from './story/yours.tsx'
import { linkAlone, page } from './styles.ts'
import { WalletForm } from './wallet-form.tsx'

export default async function Page() {
  const data = await liveDataset()
  const hacks = toHacks(data.incidents)
  const example = exampleResult(data)
  const bot = process.env.TELEGRAM_BOT_NAME || undefined
  const sent = example.length > 0 ? alert(MADE_UP, example.slice(0, 1)) : { text: 'A hacked contract can take tokens from your wallet.' }
  return (
    <main>
      <ShelfStory
        hero={<>
          {/* The story ends here too, and then asks its question in the place of the title. */}
          <div className="flex flex-col gap-4">
            <div className="story-heads">
              <h1 className="text-display">Can a hacked contract still take your tokens?</h1>
              <p aria-hidden="true" className="story-last text-display">Is one of your doors still open?</p>
            </div>
            <p className="text-soft">Paste a wallet. We check common tokens and NFTs against {hacks.length} hacks.</p>
          </div>
          <WalletForm example={example.length > 0}><a href="#inside" className={`${linkAlone} walk-cue`}>See a real hack<Down /></a><Play /></WalletForm>
        </>}
        message={sent.text}
        buttons={sent.buttons?.flat().map(b => b.text) ?? []}
        bot={bot}
      />
      <div className={`${page} after`}>
        <FoundVelo />
        <Yours hacks={hacks.length} contracts={hacks.reduce((sum, h) => sum + h.contracts, 0)} bot={!!bot} />
        <Compared />
        <Questions covers={coverage(data)} />
      </div>
    </main>
  )
}
