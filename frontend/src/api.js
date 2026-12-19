// The backend is optional. If it is missing, asleep or has no AI key, the app falls back
// to the built-in rule engine and says so.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

async function getJson(res) {
  const type = res.headers.get('content-type') || ''
  if (!res.ok || !type.includes('application/json')) throw new Error(`bad response ${res.status}`)
  return res.json()
}

export async function health(signal) {
  try {
    const res = await fetch(`${BASE}/api/health`, { signal })
    const data = await getJson(res)
    return { reachable: true, ai: !!data.ai, model: data.model || '' }
  } catch {
    return { reachable: false, ai: false, model: '' }
  }
}

export async function analyzeRemote(text, ms = 25000) {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), ms)
  try {
    const res = await fetch(`${BASE}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: ctl.signal,
    })
    return await getJson(res)
  } finally {
    clearTimeout(timer)
  }
}
