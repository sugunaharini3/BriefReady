import {
  UNCLEAR, FEATURES, TECH, TYPES, DEADLINE, BUDGET, COUNT, BRANDING, CONTENT_FROM_CLIENT, CONTENT_FROM_FREELANCER,
  REVISIONS, FORMAT, AUDIENCE, PURPOSE, HOSTING, PAYMENT, DIMS, PRI_ORDER,
} from './lexicon.js'
import { locate } from './evidence.js'

let counter = 0
const nextId = (p) => `${p}${++counter}`

// Cut a greedy match back to the last whole word.
const tidy = (s) => s.replace(/[\s,;:-]+$/, '')

function* matches(re, text) {
  const g = re.global ? re : new RegExp(re.source, re.flags + 'g')
  for (const m of text.matchAll(g)) yield m
}

export function analyze(text) {
  const items = []
  const claimed = []
  const isFree = (s, e) => !claimed.some((r) => s < r.e && e > r.s)

  const addFound = (m, props, { trim = false } = {}) => {
    let phrase = m[0].replace(/\s+$/, '')
    if (trim) phrase = tidy(phrase)
    const start = m.index
    const end = start + phrase.length
    if (!isFree(start, end)) return null
    claimed.push({ s: start, e: end })
    const it = { id: nextId('i'), source: 'rules', verified: true, quote: phrase, start, end, ...props }
    items.push(it)
    return it
  }

  const first = (res, text) => {
    for (const re of [].concat(res)) for (const m of matches(re, text)) if (isFree(m.index, m.index + m[0].length)) return m
    return null
  }

  // 1. vague wording first: it must keep its words even if a later detector also likes them
  for (const u of UNCLEAR) {
    for (const m of matches(u.re, text)) {
      if (u.skipIf && u.skipIf.test(m[0])) continue
      const phrase = m[0]
      const dupe = items.some((i) => i.label === 'unclear' && i.cat === u.cat && i.quote.toLowerCase() === phrase.toLowerCase())
      if (dupe) continue
      addFound(m, {
        label: 'unclear',
        category: u.cat,
        key: u.key,
        pri: u.pri,
        title: u.title.replace('{q}', phrase),
        reason: u.why.replace(/\{q\}/g, phrase),
        askT: u.ask,
        short: u.short,
      })
    }
  }

  const found = {} // category -> true, used for the Missing pass
  const mark = (k) => (found[k] = true)

  // 2. stated facts
  const deadline = first(DEADLINE, text)
  if (deadline) {
    addFound(deadline, { label: 'confirmed', category: 'deadline', title: `Deadline: ${deadline[0]}`, reason: 'A date or duration is stated.', checklist: `Deadline: ${deadline[0]}` })
    mark('deadline')
  }
  const budget = first(BUDGET, text)
  if (budget) {
    addFound(budget, { label: 'confirmed', category: 'budget', title: `Budget: ${budget[0]}`, reason: 'An amount is stated.', checklist: `Budget: ${budget[0]}` })
    mark('budget')
  }
  for (const m of matches(COUNT, text)) {
    const noun = m[2].toLowerCase()
    const isRev = /revision|round/.test(noun)
    const it = addFound(m, {
      label: 'confirmed',
      category: isRev ? 'revisions' : 'scope',
      title: isRev ? `Revisions: ${m[0]}` : `Size: ${m[0]}`,
      reason: isRev ? 'The number of revision rounds is stated.' : 'A count or length is stated.',
      checklist: isRev ? `Revisions: ${m[0]}` : `Scope: ${m[0]}`,
    })
    if (it) mark(it.category)
  }
  for (const re of BRANDING) {
    for (const m of matches(re, text)) {
      const it = addFound(m, { label: 'confirmed', category: 'branding', title: `Brand direction: ${m[0]}`, reason: 'The client points to existing brand assets or a colour direction.', checklist: `Use brand direction: ${m[0]}` })
      if (it) mark('branding')
    }
  }
  for (const re of CONTENT_FROM_CLIENT) {
    for (const m of matches(re, text)) {
      const it = addFound(m, { label: 'confirmed', category: 'content', title: `Content from client: ${m[0]}`, reason: 'The client says they will supply material.', checklist: 'Receive content from client' })
      if (it) mark('content')
    }
  }
  for (const m of matches(CONTENT_FROM_FREELANCER, text)) {
    const it = addFound(m, { label: 'confirmed', category: 'content', title: `Content by you: ${m[0]}`, reason: 'The client expects you to produce the content.', checklist: 'Produce the content' })
    if (it) mark('content')
  }
  for (const m of matches(REVISIONS, text)) {
    const it = addFound(m, { label: 'confirmed', category: 'revisions', title: `Revisions: ${m[0]}`, reason: 'Revision terms are stated.', checklist: `Revisions: ${m[0]}` })
    if (it) mark('revisions')
  }
  for (const m of matches(FORMAT, text)) {
    const it = addFound(m, { label: 'confirmed', category: 'format', title: `Format / channel: ${m[0]}`, reason: 'A file format or place of use is stated.', checklist: `Format / use: ${m[0]}` })
    if (it) mark('format')
  }
  for (const m of matches(AUDIENCE, text)) {
    const it = addFound(m, { label: 'confirmed', category: 'audience', title: `Audience: ${m[0]}`, reason: 'The intended users are named.', checklist: `Audience: ${m[0]}` })
    if (it) { mark('audience'); break }
  }
  for (const m of matches(PURPOSE, text)) {
    const it = addFound(m, { label: 'confirmed', category: 'purpose', title: 'Goal stated', reason: 'The client says what this is for.', checklist: 'Goal noted in brief' }, { trim: true })
    if (it) { mark('purpose'); break }
  }
  for (const m of matches(HOSTING, text)) {
    const it = addFound(m, { label: 'confirmed', category: 'hosting', title: `Mentioned: ${m[0]}`, reason: 'Launch or hosting is mentioned. What exactly is expected is still worth confirming.', checklist: null })
    if (it) { mark('hosting'); break }
  }
  for (const m of matches(PAYMENT, text)) {
    const it = addFound(m, { label: 'confirmed', category: 'payment', title: `Payment: ${m[0]}`, reason: 'Payment terms are mentioned.', checklist: `Payment terms: ${m[0]}` })
    if (it) { mark('payment'); break }
  }

  // features: only what is written, never "what shops usually have"
  let featureCount = 0
  for (const [name, re] of FEATURES) {
    const m = first(re, text)
    if (!m) continue
    const it = addFound(m, { label: 'confirmed', category: 'feature', title: `Feature: ${name}`, reason: 'The client names this directly.', checklist: `Feature: ${name}` })
    if (it) featureCount++
  }

  // deliverable types
  const typeHits = []
  for (const t of TYPES) {
    const m = first(t.re, text)
    if (m) typeHits.push({ t, m })
  }
  typeHits.sort((a, b) => a.m.index - b.m.index)
  const types = []
  let primary = null
  let platformInType = false
  for (const { t, m } of typeHits) {
    const it = addFound(m, {
      label: 'confirmed',
      category: 'type',
      typeKey: t.key,
      title: `Deliverable: ${m[0].toLowerCase()}`,
      reason: `The thing to be delivered is named (${t.label.toLowerCase()}).`,
      checklist: `Deliver: ${m[0].toLowerCase()}`,
    })
    if (it) {
      types.push(t.key)
      if (!primary) primary = t.key
      if (/android|ios|iphone|cross/i.test(m[0])) platformInType = true
    }
  }

  // tech / tools
  for (const re of TECH) {
    const m = first(re, text)
    if (m) {
      const it = addFound(m, { label: 'confirmed', category: 'tech', title: `Tool / platform: ${m[0]}`, reason: 'A tool or platform is named.', checklist: `Use ${m[0]}` })
      if (it) mark('tech')
    }
  }
  if (items.some((i) => i.category === 'unclear' && false)) mark('x')

  // the "reference" dimension is satisfied by an Unclear reference too
  if (items.some((i) => i.key === 'reference')) mark('reference')

  const staticSite = /\b(?:landing page|portfolio|brochure|static|one[- ]page|single[- ]page)\b/i.test(text)
  const ctx = {
    types,
    primary,
    featureCount,
    staticSite,
    platformInType,
    has: (k) => !!found[k],
  }

  // 3. what a brief normally needs but the request never says
  for (const d of DIMS) {
    const applies = d.applies.includes('*') || types.length === 0 || d.applies.some((a) => types.includes(a))
    if (!applies) continue
    if (d.present(ctx)) continue
    const val = (v) => (typeof v === 'function' ? v(ctx) : v)
    items.push({
      id: nextId('m'),
      label: 'missing',
      category: d.key,
      key: d.key,
      pri: d.pri,
      title: val(d.title),
      reason: val(d.why),
      ask: val(d.ask),
      short: d.short,
      source: 'rules',
      verified: true,
    })
  }

  items.sort((a, b) => (a.start ?? 1e9) - (b.start ?? 1e9) || PRI_ORDER[a.pri || 'low'] - PRI_ORDER[b.pri || 'low'])
  return { items, projectType: primary || 'other', engine: { kind: 'rules', label: 'Built-in rule engine' } }
}

// Take items from an AI response and hold them to the same standard as the rule engine:
// a Confirmed or Unclear item only keeps its label if its quote is really in the text.
export function adoptAiItems(text, raw, engineLabel) {
  const items = []
  for (const r of raw.items || []) {
    const label = ['confirmed', 'unclear', 'missing'].includes(r.label) ? r.label : 'unclear'
    const base = {
      id: nextId('a'),
      source: 'ai',
      category: r.category || 'other',
      key: r.category || 'other',
      pri: ['high', 'medium', 'low'].includes(r.priority) ? r.priority : 'medium',
      title: r.title || 'Untitled finding',
      reason: r.reason || '',
      ask: r.question || '',
      short: r.title || '',
      checklist: r.title || null,
    }
    if (label === 'missing') {
      items.push({ ...base, label, verified: true })
      continue
    }
    const pos = locate(text, r.quote)
    if (pos) {
      items.push({ ...base, label, quote: text.slice(pos.start, pos.end), ...pos, verified: true })
    } else {
      // evidence not found: never keep it as Confirmed
      items.push({
        ...base,
        label: 'unclear',
        quote: r.quote || '',
        verified: false,
        reason: `The AI quoted words that are not in the request, so this was not accepted as confirmed. ${r.reason || ''}`.trim(),
      })
    }
  }
  return { items, projectType: raw.project_type || 'other', engine: { kind: 'ai', label: engineLabel || 'AI analysis' } }
}
