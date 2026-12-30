import type { MetadataRoute } from 'next'
import { SITE } from '../alerts/messages.ts'
import { liveDataset } from '../live.ts'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ['/', '/hacks', ...(process.env.TELEGRAM_BOT_NAME ? ['/alerts'] : []), '/status']
  return [...pages, ...(await liveDataset()).incidents.map(i => `/hacks/${i.slug}`)].map(path => ({ url: SITE + path }))
}
