import { PRI_ORDER } from './lexicon.js'

export const TYPE_LABEL = {
  web: 'Website / web app', app: 'Mobile app', logo: 'Logo / branding', design: 'Graphic design', video: 'Video',
  writing: 'Writing', data: 'Data / analytics', software: 'Software / automation', other: 'Project',
}

const quoteList = (qs) => qs.map((q) => `“${q}”`).join(', ').replace(/, ([^,]*)$/, ' and $1')

// One question per topic, not per word: "modern" and "clean" become a single question about style.
export function buildQuestions(items) {
  const groups = new Map()
  for (const it of items) {
    if (it.label === 'confirmed') continue
    const key = it.key || it.category
    const g = groups.get(key) || { key, quotes: [], items: [], pri: 'low', askT: null, ask: null, short: null }
    if (it.quote) g.quotes.push(it.quote)
    g.items.push(it.id)
    if (PRI_ORDER[it.pri || 'low'] < PRI_ORDER[g.pri]) g.pri = it.pri
    if (it.label === 'unclear' && it.askT) g.askT = it.askT
    if (it.ask) g.ask = g.ask || it.ask
    g.short = g.short || it.short || it.title
    groups.set(key, g)
  }
  const out = []
  for (const g of groups.values()) {
    const uniq = [...new Set(g.quotes.map((q) => q.trim()))]
    const text = g.askT && uniq.length ? g.askT.replace('{qs}', quoteList(uniq)) : g.ask
    if (!text) continue
    out.push({ id: `q-${g.key}`, text, pri: g.pri, short: g.short, refs: g.items })
  }
  return out.sort((a, b) => PRI_ORDER[a.pri] - PRI_ORDER[b.pri])
}

export function buildChecklist(items, questions) {
  const fromRequest = items
    .filter((i) => i.label === 'confirmed')
    .map((i) => ({ id: `c-${i.id}`, text: i.checklist === undefined ? i.title : i.checklist, group: 'request' }))
    .filter((c) => c.text)
  const toSettle = questions
    .filter((q) => q.pri !== 'low')
    .map((q) => ({ id: `s-${q.id}`, text: `Agree with client: ${q.short}`, group: 'settle' }))
  return [...fromRequest, ...toSettle]
}

export function buildBrief({ text, items, questions, checklist, projectType }) {
  const by = (l) => items.filter((i) => i.label === l)
  const confirmed = by('confirmed')
  const unclear = by('unclear')
  const missing = by('missing')
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const L = []
  L.push('PROJECT BRIEF — DRAFT FOR REVIEW')
  L.push(`Prepared ${date} from the client’s message. Nothing below is assumed: each confirmed point quotes the client.`)
  L.push('')
  L.push('1. SUMMARY')
  L.push(
    `${TYPE_LABEL[projectType] || 'Project'} request. ${confirmed.length} detail${confirmed.length === 1 ? '' : 's'} confirmed, ` +
      `${unclear.length} need${unclear.length === 1 ? 's' : ''} clarifying, ${missing.length} not provided.`,
  )
  L.push('')
  L.push('2. CONFIRMED REQUIREMENTS')
  if (confirmed.length === 0) L.push('- None yet. The request does not state any requirement clearly.')
  for (const i of confirmed) {
    const quote = i.quote ? ` — client said: “${i.quote}”` : ''
    const note = i.note ? ` [client later clarified: ${i.note}]` : ''
    L.push(`- ${i.title}${quote}${note}`)
  }
  L.push('')
  L.push('3. NEEDS CLARIFYING (client’s own wording)')
  if (unclear.length === 0) L.push('- Nothing vague was found.')
  for (const i of unclear) {
    const note = i.note ? ` [client later clarified: ${i.note}]` : ''
    L.push(`- “${i.quote || i.title}” — ${i.reason.split('. ')[0].replace(/\.$/, '')}.${note}`)
  }
  L.push('')
  L.push('4. NOT PROVIDED YET — TO BE CONFIRMED')
  if (missing.length === 0) L.push('- Nothing important appears to be missing.')
  for (const i of missing) {
    const note = i.note ? ` [client later clarified: ${i.note}]` : ''
    L.push(`- ${i.title}: To be confirmed.${note}`)
  }
  L.push('')
  L.push('5. DELIVERABLES CHECKLIST')
  const req = checklist.filter((c) => c.group === 'request')
  const settle = checklist.filter((c) => c.group === 'settle')
  const box = (c) => `- [${c.done ? 'x' : ' '}] ${c.text}`
  if (req.length) { L.push('From the request:'); req.forEach((c) => L.push(box(c))) }
  if (settle.length) { L.push('To settle before starting:'); settle.forEach((c) => L.push(box(c))) }
  const custom = checklist.filter((c) => c.group === 'custom')
  if (custom.length) { L.push('Added:'); custom.forEach((c) => L.push(box(c))) }
  if (!checklist.length) L.push('- (empty)')
  L.push('')
  L.push('6. QUESTIONS FOR THE CLIENT (most important first)')
  if (!questions.length) L.push('- No open questions.')
  questions.forEach((q, n) => L.push(`${n + 1}. ${q.text}`))
  L.push('')
  L.push('7. ORIGINAL REQUEST (quoted in full)')
  text.trim().split('\n').forEach((line) => L.push(`> ${line}`))
  return L.join('\n')
}

export function questionsToText(questions) {
  const names = { high: 'MUST ASK FIRST', medium: 'SHOULD ASK', low: 'WHEN CONVENIENT' }
  const out = []
  let n = 1
  for (const p of ['high', 'medium', 'low']) {
    const group = questions.filter((q) => q.pri === p)
    if (!group.length) continue
    out.push(names[p])
    group.forEach((q) => out.push(`${n++}. ${q.text}`))
    out.push('')
  }
  return out.join('\n').trim()
}

export function checklistToText(checklist) {
  return checklist.map((c) => `- [${c.done ? 'x' : ' '}] ${c.text}`).join('\n')
}
