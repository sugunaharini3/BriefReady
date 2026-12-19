// Round 3: thread import, client-reply loop. Everything keeps character offsets into one growing text,
// so highlights and evidence stay valid after every change.
import { analyze } from './index.js'

const FIELD_WORDS = new Set(['budget', 'deadline', 'timeline', 'note', 'notes', 'subject', 'platform', 'features', 'scope', 'date', 'from', 'to', 'cc', 'bcc', 're', 'sent', 'size', 'goal', 'audience', 'status', 'price'])
const SPEAKER = /^(?:\[[^\]]{3,30}\]\s*)?([A-Za-z][A-Za-z .'-]{0,28}):[ \t]+\S/gm

// Split a pasted chat / email thread into messages. Returns ranges into the original text.
export function parseThread(text) {
  const hits = [...text.matchAll(SPEAKER)].filter((m) => !FIELD_WORDS.has(m[1].trim().toLowerCase()))
  const names = new Set(hits.map((m) => m[1].trim().toLowerCase()))
  if (hits.length >= 2 && names.size >= 2) {
    const msgs = []
    if (hits[0].index > 0 && text.slice(0, hits[0].index).trim().length > 15) msgs.push({ n: 1, speaker: 'Intro', start: 0, end: hits[0].index })
    hits.forEach((m, i) => {
      const end = i + 1 < hits.length ? hits[i + 1].index : text.length
      msgs.push({ n: msgs.length + 1, speaker: m[1].trim(), start: text.indexOf(':', m.index) + 1, end })
    })
    return msgs
  }
  const sep = [...text.matchAll(/\n[ \t]*(?:-{3,}|={3,})[^\n]*\n/g)]
  if (sep.length) {
    const cuts = [0, ...sep.flatMap((m) => [m.index, m.index + m[0].length])]
    const msgs = []
    for (let i = 0; i < cuts.length; i += 2) {
      const start = cuts[i], end = i + 1 < cuts.length ? cuts[i + 1] : text.length
      if (text.slice(start, end).trim().length > 8) msgs.push({ n: msgs.length + 1, speaker: `Message ${msgs.length + 1}`, start, end })
    }
    if (msgs.length > 1) return msgs
  }
  return [{ n: 1, speaker: 'Client', start: 0, end: text.length }]
}

export function msgOf(msgs, pos) {
  return msgs.find((m) => pos >= m.start && pos < m.end)
}

export function tagMessages(items, msgs) {
  if (msgs.length < 2) return items
  return items.map((it) => {
    const m = it.start != null ? msgOf(msgs, it.start) : null
    return m ? { ...it, msg: m.n, speaker: m.speaker } : it
  })
}

function supersede(items, cat, keyName) {
  const list = items.filter((i) => i.label === 'confirmed' && i.category === cat && i.quote)
  const last = list[list.length - 1]
  const notes = []
  for (const o of list.slice(0, -1)) {
    if (o.quote.toLowerCase() === last.quote.toLowerCase()) continue
    o.label = 'unclear'
    o.key = keyName
    o.pri = 'high'
    o.conflict = true
    o.title = `Changed later: ${o.title}`
    o.reason = `A later message says “${last.quote}” instead. The earlier value may no longer apply.`
    o.ask = `Earlier you wrote “${o.quote}”, later “${last.quote}”. Which one is final?`
    o.short = `Which ${keyName} is final`
    o.checklist = null
    notes.push(`${keyName === 'deadline' ? 'Deadline' : 'Budget'} changed: “${o.quote}” → “${last.quote}”`)
  }
  return notes
}

export function analyzeThread(text) {
  const msgs = parseThread(text)
  if (msgs.length < 2) return { ...analyze(text), messages: msgs, conflicts: [] }
  const base = analyze(text)
  let items = []
  for (const m of msgs) {
    const part = text.slice(m.start, m.end)
    if (part.trim().length < 8) continue
    for (const it of analyze(part).items) {
      if (it.label === 'missing') continue
      items.push({ ...it, id: `m${m.n}-${it.id}`, start: it.start + m.start, end: it.end + m.start, msg: m.n, speaker: m.speaker })
    }
  }
  items = items.concat(base.items.filter((i) => i.label === 'missing'))
  const conflicts = [...supersede(items, 'deadline', 'deadline'), ...supersede(items, 'budget', 'budget')]
  items.sort((a, b) => (a.start ?? 1e9) - (b.start ?? 1e9))
  return { items, projectType: base.projectType, messages: msgs, conflicts, engine: { kind: 'rules', label: `Rule engine · thread of ${msgs.length} messages` } }
}

const MAP = { deadline: 'deadline', budget: 'budget', scope: 'size', feature: 'features', tech: 'platform', branding: 'branding', content: 'content', audience: 'audience', revisions: 'revisions', format: 'format', hosting: 'hosting', payment: 'payment', purpose: 'goal', type: 'deliverable' }

export const countsOf = (items) => ['confirmed', 'unclear', 'missing'].map((l) => items.filter((i) => i.label === l).length)

// Read the client's answer, close the questions it answers, flag what it contradicts.
export function applyReply(items, text, reply, replyNo) {
  const clean = reply.trim()
  const sep = `\n\n--- Client reply ${replyNo} ---\n`
  const newText = text + sep + clean
  const offset = text.length + sep.length
  const r = analyze(clean)
  let out = items.map((x) => ({ ...x }))
  const changes = []
  const replyFeatures = r.items.filter((i) => i.label === 'confirmed' && i.category === 'feature').length
  let n = 0
  for (const f of r.items) {
    const shifted = { ...f, id: `r${replyNo}-${++n}`, start: f.start != null ? f.start + offset : f.start, end: f.end != null ? f.end + offset : f.end, source: 'reply', reply: replyNo }
    if (f.label === 'missing') continue
    if (f.label === 'unclear') {
      if (!out.some((o) => o.label === 'unclear' && o.quote?.toLowerCase() === f.quote.toLowerCase())) {
        out.push(shifted)
        changes.push(`New vague wording in the reply: “${f.quote}”`)
      }
      continue
    }
    const key = MAP[f.category]
    const resolvable = key && !(key === 'features' && replyFeatures < 2)
    const open = resolvable ? out.filter((o) => o.label !== 'confirmed' && (o.key === key || o.category === key)) : []
    if (open.length) {
      const [first, ...rest] = open
      Object.assign(first, {
        label: 'confirmed', category: f.category, quote: f.quote, start: shifted.start, end: shifted.end, verified: true, source: 'reply', reply: replyNo,
        title: `Answered: ${f.title}`, reason: `Settled by client reply ${replyNo}.`, checklist: f.checklist,
      })
      changes.push(`${first.short || key} answered: “${f.quote}”`)
      if (rest.length) {
        const ids = new Set(rest.map((x) => x.id))
        out = out.filter((x) => !ids.has(x.id))
        changes.push(`${rest.length} vague phrase(s) on the same topic are now settled`)
      }
      continue
    }
    const same = out.find((o) => o.label === 'confirmed' && o.category === f.category && o.quote?.toLowerCase() === f.quote.toLowerCase())
    if (same) continue
    out.push(shifted)
    changes.push(`New confirmed detail: “${f.quote}”`)
    if (f.category === 'deadline' || f.category === 'budget') changes.push(...supersede(out, f.category, f.category))
  }
  if (!changes.length) changes.push('No new requirement or answer was found in this reply.')
  return { items: out, text: newText, changes, counts: countsOf(out) }
}
