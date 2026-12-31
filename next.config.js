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
  // Nothing in helm uses the image optimizer for outside images, so none are allowed.
  images: {
    remotePatterns: [],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // Nobody should frame the admin portal (clickjacking).
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // The invite link carries a token in the URL: don't pass it on.
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
}

module.exports = nextConfig
