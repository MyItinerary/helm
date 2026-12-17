/* eslint-disable @typescript-eslint/no-var-requires */
const path = require('path')

// Staging is open to anyone with the link so testers can use it, which also
// lets crawlers find it. NEXT_PUBLIC_APP_ENV=staging makes every response say
// "noindex" so it stays out of search results. Production leaves it unset.
const isStaging = (process.env.NEXT_PUBLIC_APP_ENV || '').trim().toLowerCase() === 'staging'

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  async headers() {
    if (!isStaging) return []
    return [
      {
        source: '/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }],
      },
    ]
  },
  sassOptions: {
    includePaths: [path.join(__dirname, 'styles')],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'img.pokemondb.net',
        port: '',
      },
    ],
  },
}

module.exports = nextConfig
