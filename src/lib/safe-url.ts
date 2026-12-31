// Links come from the API (a listing's booking page, its source post, its
// photos), and a guide or an import can put anything there. A `javascript:`
// link runs in the admin's session when clicked, so only web addresses are
// ever turned into a link.
export function safeHttpUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch {
    return undefined
  }
}

// Where to go after sign-in: a page of this site, never another one.
// "/\evil.com" counts as "//evil.com" to a browser, so backslashes and
// control characters are refused.
export function safeCallbackPath(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || /[\\\u0000-\u001f\u007f]/.test(value)) return '/'
  try {
    const url = new URL(value, 'https://helm.invalid')
    return url.origin === 'https://helm.invalid' ? url.pathname + url.search + url.hash : '/'
  } catch {
    return '/'
  }
}
