// Access-code gate for every page, image and API call.
import { next } from '@vercel/functions'

export const config = { matcher: '/((?!login\\.html|api/login|api/health|favicon\\.svg).*)' }

async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
}

export default async function middleware(request) {
  const code = process.env.ACCESS_CODE
  if (!code) return next()
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)drishti=([a-f0-9]+)/)
  if (m && m[1] === await sha256(`${code}:drishti-v1`)) return next()
  const url = new URL(request.url)
  if (url.pathname.startsWith('/api/')) return new Response(JSON.stringify({ error: 'Not signed in' }), { status: 401, headers: { 'content-type': 'application/json' } })
  return Response.redirect(new URL('/login.html', request.url), 302)
}
