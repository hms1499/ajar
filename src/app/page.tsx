import { alert } from '../alerts/messages.ts'
import { coverage } from '../data.ts'
import { exampleResult } from '../example.ts'
import { toHacks } from '../hacks.ts'
import { liveDataset } from '../live.ts'
import { formatDate } from '../view.ts'
import { Down } from './icons.tsx'
import { Compared, MADE_UP, Questions } from './landing.tsx'
import { FoundVelo } from './story/found.tsx'
import { ShelfStory } from './story/shelf-story.tsx'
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
          <div className="story-heads">
            <h1 className="text-display">Find out if a hacked contract can still take your tokens or NFTs</h1>
            <p aria-hidden="true" className="story-last text-display">Is one of your doors still open?</p>
          </div>
          <WalletForm example={example.length > 0}><a href="#inside" className={`${linkAlone} walk-cue`}>See a real hack<Down /></a></WalletForm>
        </>}
        hacks={hacks.length}
        rows={hacks.slice(0, 4).reverse().map(({ name, date }) => ({ name: name.replace(/ Hack$/, ''), date: formatDate(date) }))}
        message={sent.text}
        buttons={sent.buttons?.flat().map(b => b.text) ?? []}
        bot={bot}
      />
      <FoundVelo />
      <div className={`${page} after`}>
        <Yours hacks={hacks.length} contracts={hacks.reduce((sum, h) => sum + h.contracts, 0)} bot={!!bot} />
        <Compared />
        <Questions covers={coverage(data)} />
      </div>
    </main>
  )
}
