// Evidence helpers: every Confirmed / Unclear item must point at words the client really wrote.

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Find `quote` inside `text`. Tolerates case and whitespace differences, nothing else.
export function locate(text, quote) {
  if (!quote || !quote.trim()) return null
  let i = text.indexOf(quote)
  if (i >= 0) return { start: i, end: i + quote.length }
  const q = quote.trim()
  i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i >= 0) return { start: i, end: i + q.length }
  const m = new RegExp(escapeRe(q).replace(/\s+/g, '\\s+'), 'i').exec(text)
  return m ? { start: m.index, end: m.index + m[0].length } : null
}

// Turn items into non-overlapping, ordered highlight segments for display.
export function buildSegments(text, items) {
  const marks = items
    .filter((it) => it.label !== 'missing' && it.start != null && it.end != null)
    .sort((a, b) => a.start - b.start || b.end - a.end)
  const out = []
  let pos = 0
  for (const it of marks) {
    if (it.start < pos) continue
    if (it.start > pos) out.push({ text: text.slice(pos, it.start) })
    out.push({ text: text.slice(it.start, it.end), item: it })
    pos = it.end
  }
  if (pos < text.length) out.push({ text: text.slice(pos) })
  return out
}
