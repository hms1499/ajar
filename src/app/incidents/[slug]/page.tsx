import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CHAIN_IDS, CHAINS } from '../../../chains.ts'
import { loadDataset } from '../../../data.ts'
import { formatDate } from '../../../view.ts'
import { button, link, mono, page, title } from '../../styles.ts'

type Props = { params: Promise<{ slug: string }> }

const find = async ({ params }: Props) => {
  const { slug } = await params
  return loadDataset().incidents.find(i => i.slug === slug)
}

export const dynamicParams = false
export const generateStaticParams = () => loadDataset().incidents.map(({ slug }) => ({ slug }))

export async function generateMetadata(props: Props): Promise<Metadata> {
  const incident = await find(props)
  return { title: incident?.name, description: incident?.description }
}

export default async function Page(props: Props) {
  const incident = await find(props)
  if (!incident) notFound()
  const chains = CHAIN_IDS.flatMap(id => {
    const contracts = incident.contracts.filter(c => c.chainId === id)
    return contracts.length ? [{ ...CHAINS[id], contracts }] : []
  })
  const external = { target: '_blank', rel: 'noopener noreferrer' }

  return (
    <main className={`${page} flex flex-col gap-8`}>
      <div className="flex flex-col gap-2">
        <h1 className={title}>{incident.name}</h1>
        <p className="text-[19px] text-soft">
          {new Intl.ListFormat('en').format(chains.map(c => c.name))}, {formatDate(incident.date)}
        </p>
      </div>
      <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
        <div className="flex min-w-0 flex-[999_1_min(520px,100%)] flex-col items-start gap-8">
          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">What happened</h2>
            <p className="max-w-[65ch]">{incident.description}</p>
          </section>
          <section className="flex max-w-full flex-col gap-2">
            <h2 className="text-xl font-bold">Sources</h2>
            <ul className="flex flex-col">
              {incident.sources.map(url => (
                <li key={url}>
                  <a className={`${link} inline-block py-1.5 wrap-anywhere`} href={url} {...external}>{url.replace('https://', '')}</a>
                </li>
              ))}
            </ul>
            <p className="max-w-[65ch] text-[15px] text-quiet">
              Description, sources and contract list from the public{' '}
              <a className={link} href="https://github.com/RevokeCash/approval-exploit-list" {...external}>Revoke.cash exploit list</a>, MIT licence. We do not verify each entry ourselves yet.
            </p>
          </section>
          <Link className={button} href="/">Check a wallet</Link>
        </div>
        <section className="flex min-w-0 flex-[1_1_min(400px,100%)] flex-col gap-6">
          {chains.map(({ name, chain, contracts }) => (
            <div key={name}>
              <h2 className="mb-2 text-xl font-bold">{contracts.length} hacked contract{contracts.length === 1 ? '' : 's'} on {name}</h2>
              <ul className="border-t border-line">
                {contracts.map(({ address }) => (
                  <li key={address} className="border-b border-line">
                    <a className={`${link} ${mono} block py-2.5`} href={`${chain.blockExplorers?.default.url}/address/${address}`} {...external}>{address}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </div>
    </main>
  )
}
