import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CHAIN_IDS, CHAINS, OTHER_CHAINS } from '../../../chains.ts'
import { liveDataset, recordOf } from '../../../live.ts'
import { formatDate, formatTime, stolenText } from '../../../view.ts'
import { ChainLogo } from '../../logos.tsx'
import { link, mono, page } from '../../styles.ts'
import { WalletForm } from '../../wallet-form.tsx'

type Props = { params: Promise<{ slug: string }> }

const find = async ({ params }: Props) => {
  const { slug } = await params
  return (await liveDataset()).incidents.find(i => i.slug === slug)
}

export const generateStaticParams = async () => (await liveDataset()).incidents.map(({ slug }) => ({ slug }))

export async function generateMetadata(props: Props): Promise<Metadata> {
  const incident = await find(props)
  return { title: incident?.name, description: incident?.description }
}

export default async function Page(props: Props) {
  const incident = await find(props)
  if (!incident) notFound()
  const record = incident.checked ? await recordOf(incident.slug) : null
  const chains = CHAIN_IDS.flatMap(id => {
    const contracts = incident.contracts.filter(c => c.chainId === id)
    return contracts.length ? [{ id, ...CHAINS[id], contracts }] : []
  })
  const external = { target: '_blank', rel: 'noopener noreferrer' }

  return (
    <main className={`${page} flex flex-col gap-9 py-9 sm:py-12`}>
      <div className="flex flex-col gap-2">
        <p><a className={link} href="/hacks">All hacks</a></p>
        <h1 className="text-title">{incident.name}</h1>
        <p className="text-soft">Hacked {formatDate(incident.date)}, {stolenText(incident.stolen)}</p>
      </div>
      <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
        <div className="flex min-w-0 flex-[999_1_min(520px,100%)] flex-col items-start gap-8">
          <section className="flex flex-col gap-2">
            <h2 className="text-heading">What happened</h2>
            <p className="max-w-[65ch]">{incident.description}</p>
          </section>
          <section className="flex w-full max-w-[620px] flex-col gap-3">
            <h2 className="text-heading">Can it still take your tokens?</h2>
            <WalletForm />
          </section>
          <section className="flex max-w-full flex-col gap-2">
            <h2 className="text-heading">Sources</h2>
            <ul className="flex flex-col">
              {incident.sources.map(url => (
                <li key={url}>
                  <a className={`${link} inline-block py-1.5 wrap-anywhere`} href={url} {...external}>{url.replace('https://', '')}</a>
                </li>
              ))}
            </ul>
            <p className="max-w-[65ch] text-sm text-quiet">
              {incident.checked ? `Ajar added this hack after checking these transactions on-chain on ${formatDate(incident.checked)}. It was not on the public ` : 'Description, sources and contract list from the public '}
              <a className={link} href="https://github.com/RevokeCash/approval-exploit-list" {...external}>Revoke.cash exploit list</a>
              {incident.checked ? ' that day.' : ', MIT licence. We do not verify each entry ourselves yet.'}
            </p>
            {record && (
              <p className="max-w-[65ch] text-sm text-quiet">
                This entry has been on our locked record since {formatTime(record.writtenAt)}. Until {formatDate(record.lockedUntil)} nobody can change or delete it, not even Ajar.{' '}
                <a className={link} href={`/api/record/${incident.slug}`} {...external}>Open it on Hippius, Bittensor Subnet 75</a>
              </p>
            )}
          </section>
        </div>
        <section className="flex min-w-0 flex-[1_1_min(400px,100%)] flex-col gap-6">
          {chains.map(({ id, name, chain, contracts }) => (
            <div key={name}>
              <h2 className="mb-3 flex items-center gap-2.5 text-heading"><ChainLogo id={id} />{contracts.length} hacked contract{contracts.length === 1 ? '' : 's'} on {name}</h2>
              <ul className="border-t border-line">
                {contracts.map(({ address }) => (
                  <li key={address} className="border-b border-line">
                    <a className={`${link} ${mono} block py-2.5`} href={`${chain.blockExplorers?.default.url}/address/${address}`} {...external}>{address}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="text-sm text-quiet">A hack can have contracts on more chains than these. {OTHER_CHAINS}</p>
        </section>
      </div>
    </main>
  )
}
