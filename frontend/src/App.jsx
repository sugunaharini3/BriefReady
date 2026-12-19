import { useEffect, useMemo, useState, useCallback } from 'react'
import { adoptAiItems } from './engine/index.js'
import { analyzeThread, applyReply, parseThread, tagMessages, countsOf } from './engine/thread.js'
import { buildQuestions, buildChecklist, buildBrief, TYPE_LABEL } from './engine/generate.js'
import { PRI_ORDER } from './engine/lexicon.js'
import { health, analyzeRemote } from './api.js'
import { Logo } from './components/ui.jsx'
import { copyText } from './util.js'
import RequestPane from './components/RequestPane.jsx'
import Findings from './components/Findings.jsx'
import { BriefTab, ChecklistTab, QuestionsTab } from './components/Tabs.jsx'
import { ReplyPanel, ProjectsPanel, SharedView } from './components/Panels.jsx'

const KEY = 'briefready.session.v1'
const PKEY = 'briefready.projects.v1'
const loadProjects = () => {
  try { return JSON.parse(localStorage.getItem(PKEY)) || [] } catch { return [] }
}
const readShare = () => {
  try {
    const m = window.location.hash.match(/^#share=(.+)$/)
    return m ? JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))))) : null
  } catch { return null }
}
const encodeShare = (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_')
const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} }
}

export default function App() {
  const shared = useMemo(readShare, [])
  if (shared) return <SharedView data={shared} />
  return <Main />
}

function Main() {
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
  const [versions, setVersions] = useState(saved.versions || [])
  const [lastChanges, setLastChanges] = useState(null)
  const [projects, setProjects] = useState(loadProjects)
  const [showProjects, setShowProjects] = useState(false)

  // wake the backend (free hosts sleep) and learn whether an AI key is configured
  useEffect(() => {
    const ctl = new AbortController()
    health(ctl.signal).then((h) => setServer({ checked: true, ...h }))
    return () => ctl.abort()
  }, [])

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify({ text, result, items, qOver, qCustom, cOver, cCustom, draft, versions })) } catch { /* storage can be blocked */ }
  }, [text, result, items, qOver, qCustom, cOver, cCustom, draft, versions])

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
    const msgs = parseThread(clean)
    if (!out) out = analyzeThread(clean)
    else out = { ...out, items: tagMessages(out.items, msgs) }
    if (out.conflicts?.length) note = (note ? note + ' ' : '') + `Contradictions found between messages: ${out.conflicts.join('; ')}.`
    setResult({ text: clean, projectType: out.projectType, engine: out.engine, note })
    setItems(out.items)
    setVersions([{ id: 'v0', label: 'Original request', at: Date.now(), counts: countsOf(out.items), changes: out.conflicts || [] }])
    setLastChanges(null)
    setQOver({}); setQCustom([]); setCOver({}); setCCustom([]); setDraft(null)
    setTab('findings')
    setBusy(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onReply = (reply) => {
    const no = versions.length
    const r = applyReply(items, result.text, reply, no)
    setItems(r.items)
    setResult({ ...result, text: r.text })
    setVersions((v) => [...v, { id: `v${no}`, label: `After client reply ${no}`, at: Date.now(), counts: r.counts, changes: r.changes }])
    setLastChanges(r.changes)
    notify(`Reply applied — ${r.counts[2]} still missing`)
  }

  const snapshot = () => ({ text, result, items, qOver, qCustom, cOver, cCustom, draft, versions })
  const persistProjects = (list) => {
    setProjects(list)
    try { localStorage.setItem(PKEY, JSON.stringify(list)) } catch { notify('Could not save: browser storage is blocked') }
  }
  const saveProject = () => {
    if (!result) return
    const name = (window.prompt('Name this project', projects.find((p) => p.id === result.projectId)?.name || result.text.slice(0, 40)) || '').trim()
    if (!name) return
    const snap = snapshot()
    const existing = projects.find((p) => p.name === name)
    const id = existing?.id || `p${Date.now()}`
    const entry = { id, name, versions: [...(existing?.versions || []), { at: Date.now(), snap }] }
    persistProjects([...projects.filter((p) => p.id !== id), entry])
    notify(`Saved “${name}” (version ${entry.versions.length})`)
  }
  const loadSnap = (s) => {
    setText(s.text || ''); setResult(s.result); setItems(s.items || []); setQOver(s.qOver || {}); setQCustom(s.qCustom || [])
    setCOver(s.cOver || {}); setCCustom(s.cCustom || []); setDraft(s.draft || null); setVersions(s.versions || []); setLastChanges(null)
    setTab('findings'); setShowProjects(false)
  }
  const shareLink = async () => {
    const data = { b: briefText, c: counts, p: TYPE_LABEL[result.projectType] }
    const url = `${window.location.origin}${window.location.pathname}#share=${encodeShare(data)}`
    notify((await copyText(url)) ? 'Share link copied — it opens a read-only brief' : 'Could not copy the link')
  }
  const printBrief = () => {
    const w = window.open('', '_blank')
    if (!w) return notify('Allow pop-ups to print')
    const esc = briefText.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    w.document.write(`<title>Project brief</title><pre style="font:13px/1.6 ui-monospace,monospace;white-space:pre-wrap;max-width:760px;margin:24px auto">${esc}</pre>`)
    w.document.close(); w.focus(); w.print()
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
    ['reply', 'Client reply', versions.length > 1 ? versions.length - 1 : null],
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
        <div className="flex flex-wrap items-center gap-2">
          {result && <button className="btn-ghost !py-1.5 !text-xs" onClick={saveProject}>Save</button>}
          <button className="btn-ghost !py-1.5 !text-xs" onClick={() => setShowProjects(true)}>Projects{projects.length ? ` (${projects.length})` : ''}</button>
          {result && <button className="btn-ghost !py-1.5 !text-xs" onClick={shareLink}>Share link</button>}
        </div>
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
              {tab === 'reply' && <ReplyPanel versions={versions} onApply={onReply} lastChanges={lastChanges} />}
              {tab === 'brief' && (
                <BriefTab
                  onPrint={printBrief} briefText={briefText} draft={draft} stale={stale} notify={notify}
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
        <p className="mt-1">Team CYPHORA · Harini KS &amp; Nethra R · Built for the TryHackingMe hackathon, final round.</p>
      </footer>

      {showProjects && (
        <ProjectsPanel
          projects={projects} onClose={() => setShowProjects(false)}
          onOpen={(p) => loadSnap(p.versions[p.versions.length - 1].snap)}
          onRestore={(p, i) => loadSnap(p.versions[i].snap)}
          onDelete={(id) => persistProjects(projects.filter((p) => p.id !== id))}
        />
      )}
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
