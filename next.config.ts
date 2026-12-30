import type { NextConfig } from 'next'

const config: NextConfig = {
  poweredByHeader: false,
  // Messages of the bot that people already have link there.
  redirects: async () => [{ source: '/incidents/:slug', destination: '/hacks/:slug', permanent: true }],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
      ],
    },
  ],
}

export default config
