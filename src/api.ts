// Thin client for the Drishti backend. Offline builds (zip, shared preview) have no /api.
export async function api<T = any>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, { credentials: 'same-origin', ...init, headers: { 'content-type': 'application/json', ...(init?.headers || {}) } })
  if (r.status === 401) { location.href = '/login.html'; throw new Error('Not signed in') }
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || `Server error ${r.status}`)
  return j as T
}
let probe: Promise<boolean> | null = null
export function isServer(): Promise<boolean> {
  if (location.protocol === 'file:') return Promise.resolve(false)
  probe ??= fetch('/api/health', { credentials: 'same-origin' }).then(async r => {
    if (r.status === 401) { location.href = '/login.html'; return false }
    return r.ok && (await r.json().catch(() => ({}))).ok === true
  }).catch(() => false)
  return probe
}
