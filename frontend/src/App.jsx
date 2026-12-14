import { useEffect, useMemo, useState, useCallback } from 'react'
import { analyze, adoptAiItems } from './engine/index.js'
import { buildQuestions, buildChecklist, buildBrief, TYPE_LABEL } from './engine/generate.js'
import { PRI_ORDER } from './engine/lexicon.js'
import { health, analyzeRemote } from './api.js'
import { Logo } from './components/ui.jsx'
import RequestPane from './components/RequestPane.jsx'
import Findings from './components/Findings.jsx'
import { BriefTab, ChecklistTab, QuestionsTab } from './components/Tabs.jsx'

const KEY = 'briefready.session.v1'
const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} }
}

export default function App() {
  const saved = useMemo(load, [])
  const [text, setText] = useState(saved.text || '')
  const [result, setResult] = useState(saved.result || null) // { text, projectType, engine, note }
  const [items, setItems] = useState(saved.items || [])
  const [qOver, setQOver] = useState(saved.qOver || {})
  const [qCustom, setQCustom] = useState(saved.qCustom || [])
  const [cOver, setCOver] = useState(saved.cOver || {})
  const [cCustom, setCCustom] = useState(saved.cCustom || [])
  const [draft, setDraft] = useState(saved.draft || null) // { text, base }
  const [tab, setTab] = useState('findings')
  const [activeId, setActiveId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [useAi, setUseAi] = useState(true)
  const [server, setServer] = useState({ checked: false, reachable: false, ai: false, model: '' })
  const [toast, setToast] = useState('')

  // wake the backend (free hosts sleep) and learn whether an AI key is configured
  useEffect(() => {
    const ctl = new AbortController()
    health(ctl.signal).then((h) => setServer({ checked: true, ...h }))
    return () => ctl.abort()
  }, [])

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify({ text, result, items, qOver, qCustom, cOver, cCustom, draft })) } catch { /* storage can be blocked */ }
  }, [text, result, items, qOver, qCustom, cOver, cCustom, draft])

  const notify = useCallback((m) => {
    setToast(m)
    clearTimeout(notify.t)
    notify.t = setTimeout(() => setToast(''), 2200)
  }, [])

  // ---- derived outputs ----
  const baseQ = useMemo(() => buildQuestions(items), [items])
  const questions = useMemo(() => {
    const kept = baseQ
      .filter((q) => !qOver[q.id]?.removed)
      .map((q) => ({ ...q, ...(qOver[q.id] || {}) }))
    return [...kept, ...qCustom.map((q) => ({ ...q, ...(qOver[q.id] || {}) })).filter((q) => !q.removed)].sort(
      (a, b) => PRI_ORDER[a.pri] - PRI_ORDER[b.pri],
    )
  }, [baseQ, qOver, qCustom])

  const checklist = useMemo(() => {
    const base = buildChecklist(items, baseQ.filter((q) => !qOver[q.id]?.removed))
      .filter((c) => !cOver[c.id]?.removed)
      .map((c) => ({ ...c, ...(cOver[c.id] || {}) }))
    const custom = cCustom.filter((c) => !cOver[c.id]?.removed).map((c) => ({ ...c, ...(cOver[c.id] || {}), group: 'custom' }))
    return [...base, ...custom]
  }, [items, baseQ, qOver, cOver, cCustom])

  const generated = useMemo(
    () => (result ? buildBrief({ text: result.text, items, questions, checklist, projectType: result.projectType }) : ''),
    [result, items, questions, checklist],
  )
  const briefText = draft ? draft.text : generated
  const stale = !!draft && draft.base !== generated

  // ---- actions ----
  const runAnalysis = async () => {
    const clean = text.trim()
    if (clean.length < 15) return
    setBusy(true)
    let out = null
    let note = ''
    if (useAi && server.ai) {
      try {
        const raw = await analyzeRemote(clean)
        out = adoptAiItems(clean, raw, raw.model ? `AI analysis · ${raw.model}` : 'AI analysis')
      } catch {
        note = 'The AI service did not answer in time, so the built-in rule engine was used instead.'
      }
    }
    if (!out) out = analyze(clean)
    setResult({ text: clean, projectType: out.projectType, engine: out.engine, note })
    setItems(out.items)
    setQOver({}); setQCustom([]); setCOver({}); setCCustom([]); setDraft(null)
    setTab('findings')
    setBusy(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const editRequest = () => { setText(result.text); setResult(null) }

  const patchItem = (id, p) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const addQuestion = (t) => setQCustom((xs) => [...xs, { id: `qc-${Date.now()}`, text: t, pri: 'medium', short: 'Added by you' }])
  const addCheck = (t) => setCCustom((xs) => [...xs, { id: `cc-${Date.now()}`, text: t, done: false }])
  const patchQ = (id, p) => setQOver((o) => ({ ...o, [id]: { ...(o[id] || {}), ...p } }))
  const patchC = (id, p) => setCOver((o) => ({ ...o, [id]: { ...(o[id] || {}), ...p } }))

  const counts = ['confirmed', 'unclear', 'missing'].map((l) => items.filter((i) => i.label === l).length)
  const tabs = [
    ['findings', 'Findings', items.length],
    ['brief', 'Brief', null],
    ['checklist', 'Checklist', checklist.length],
    ['questions', 'Questions', questions.length],
  ]

  const engineLine = !server.checked
    ? 'Checking analysis service…'
    : server.ai
      ? `AI analysis available${server.model ? ` (${server.model})` : ''} · rule engine as backup`
      : 'Rule engine active · AI service not configured'

  return (
    <div className="mx-auto max-w-[1180px] px-4 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 py-5">
        <Logo />
        <span className="rounded-full border border-rule bg-card px-3 py-1 text-xs text-soft" role="status">
          <span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${server.ai ? 'bg-ok' : 'bg-warn'}`} />
          {engineLine}
        </span>
      </header>

      <div className="max-w-2xl pb-7 pt-3">
        <h1 className="font-display text-[2.1rem] font-semibold leading-[1.1] tracking-tight sm:text-5xl">
          Know what the client <span className="mark-unclear px-1">actually said</span> before you say yes.
        </h1>
        <p className="mt-4 text-[17px] leading-relaxed text-soft">
          Paste a vague project message. BriefReady separates what is stated from what is fuzzy and what was never mentioned, and shows the client’s own words next to every call it makes.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <div className="lg:sticky lg:top-4">
          <RequestPane
            items={items} text={text} setText={setText} result={result} activeId={activeId} setActiveId={setActiveId}
            onAnalyze={runAnalysis} onEdit={editRequest} busy={busy} useAi={useAi} setUseAi={setUseAi} server={server}
          />
        </div>

        <main>
          {!result ? <Intro /> : (
            <section className="card p-5" aria-live="polite">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-semibold">{TYPE_LABEL[result.projectType] || 'Project'} request</h2>
                  <p className="text-sm text-soft">
                    <b className="text-ok">{counts[0]}</b> confirmed · <b className="text-warn">{counts[1]}</b> unclear · <b className="text-gap">{counts[2]}</b> missing
                  </p>
                </div>
                <span className="chip border border-rule bg-paper text-soft" title="Which engine produced these findings">{result.engine.label}</span>
              </div>
              {result.note && <p className="mb-3 rounded-lg bg-warn-bg/60 p-2.5 text-sm text-warn">{result.note}</p>}

              <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-rule">
                {tabs.map(([k, name, n]) => (
                  <button
                    key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                    className={`-mb-px whitespace-nowrap border-b-2 px-3.5 py-2 text-sm font-medium ${tab === k ? 'border-teal text-teal' : 'border-transparent text-soft hover:text-ink'}`}
                  >
                    {name}{n != null && <span className="ml-1.5 text-xs text-soft">{n}</span>}
                  </button>
                ))}
              </div>

              {tab === 'findings' && (
                <Findings
                  items={items} activeId={activeId} setActiveId={setActiveId}
                  onLabel={(id, label) => patchItem(id, { label })}
                  onNote={(id, note) => patchItem(id, { note })}
                  onRemove={(id) => setItems((xs) => xs.filter((x) => x.id !== id))}
                />
              )}
              {tab === 'brief' && (
                <BriefTab
                  briefText={briefText} draft={draft} stale={stale} notify={notify}
                  onEdit={(t) => setDraft({ text: t, base: draft ? draft.base : generated })}
                  onRegenerate={() => setDraft(null)}
                />
              )}
              {tab === 'checklist' && (
                <ChecklistTab
                  checklist={checklist} notify={notify}
                  onToggle={(id) => patchC(id, { done: !checklist.find((c) => c.id === id)?.done })}
                  onText={(id, t) => (cCustom.some((c) => c.id === id) ? setCCustom((xs) => xs.map((c) => (c.id === id ? { ...c, text: t } : c))) : patchC(id, { text: t }))}
                  onRemove={(id) => patchC(id, { removed: true })}
                  onAdd={addCheck}
                />
              )}
              {tab === 'questions' && (
                <QuestionsTab
                  questions={questions} notify={notify}
                  onText={(id, t) => patchQ(id, { text: t })}
                  onPri={(id, p) => patchQ(id, { pri: p })}
                  onRemove={(id) => patchQ(id, { removed: true })}
                  onAdd={addQuestion}
                />
              )}
            </section>
          )}
        </main>
      </div>

      <footer className="mt-14 border-t border-rule pt-5 text-sm text-soft">
        <p className="max-w-3xl">
          BriefReady gives you a draft to check, not a verdict. Matching a phrase proves the client wrote those words; it cannot prove how they meant them. You make the final call on every label.
        </p>
        <p className="mt-1">Team CYPHORA · Harini KS &amp; Nethra R · Built for the TryHackingMe hackathon, Round 2.</p>
      </footer>

      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm text-paper shadow-lg">{toast}</div>
      )}
    </div>
  )
}

function Intro() {
  return (
    <section className="card p-6">
      <h2 className="font-display text-xl font-semibold">What you get back</h2>
      <p className="mt-1 text-sm text-soft">Every call comes with the words that caused it. Here is the idea on a one-line request:</p>
      <p className="mt-4 rounded-lg border border-rule bg-paper/60 p-4 font-display text-lg leading-8">
        “Build a <span className="mark-unclear px-0.5">modern</span> <span className="mark-confirmed px-0.5">shopping website</span> <span className="mark-unclear px-0.5">quickly</span>.”
      </p>
      <ul className="mt-4 space-y-2.5 text-[15px]">
        <li className="flex gap-3"><span className="chip h-6 shrink-0 self-start bg-ok-bg text-ok">Confirmed</span><span><b>shopping website</b> — the thing to build is stated.</span></li>
        <li className="flex gap-3"><span className="chip h-6 shrink-0 self-start bg-warn-bg text-warn">Unclear</span><span><b>modern</b>, <b>quickly</b> — words that have no date or design behind them.</span></li>
        <li className="flex gap-3"><span className="chip h-6 shrink-0 self-start bg-gap-bg text-gap">Missing</span><span>deadline, budget, number of pages — never mentioned, so never assumed. No cart or login is invented either.</span></li>
      </ul>
      <p className="mt-5 text-sm text-soft">
        Then you get an editable brief, a deliverables checklist and the questions to send back, with the most important ones first. Paste a message on the left, or try an example.
      </p>
    </section>
  )
}
