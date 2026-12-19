import { useMemo } from 'react'
import { buildSegments } from '../engine/evidence.js'
import { SAMPLES } from '../util.js'

const MAX = 6000

export default function RequestPane({ items, text, setText, result, activeId, setActiveId, onAnalyze, onEdit, busy, useAi, setUseAi, server }) {
  const segments = useMemo(() => (result ? buildSegments(result.text, items) : []), [result, items])

  if (result) {
    return (
      <section className="card p-5" aria-label="Original request">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">The request, as written</h2>
          <button className="btn-ghost !py-1.5" onClick={onEdit}>Edit &amp; re-run</button>
        </div>
        <p className="whitespace-pre-wrap rounded-lg border border-rule bg-paper/60 p-4 text-[15px] leading-8">
          {segments.map((s, i) =>
            s.item ? (
              <mark
                key={i}
                id={`mark-${s.item.id}`}
                onMouseEnter={() => setActiveId(s.item.id)}
                onMouseLeave={() => setActiveId(null)}
                onClick={() => document.getElementById(`card-${s.item.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                className={`cursor-pointer rounded-sm px-0.5 text-ink ${s.item.label === 'confirmed' ? 'mark-confirmed' : 'mark-unclear'} ${activeId === s.item.id ? 'mark-on' : ''}`}
              >
                {s.text}
              </mark>
            ) : (
              <span key={i}>{s.text}</span>
            ),
          )}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-soft">
          <span className="inline-flex items-center gap-1.5"><span className="mark-confirmed px-1.5 text-ink">stated</span> confirmed</span>
          <span className="inline-flex items-center gap-1.5"><span className="mark-unclear px-1.5 text-ink">vague</span> unclear</span>
          <span>Missing items have no words to highlight, so they are listed on the right.</span>
        </div>
      </section>
    )
  }

  return (
    <section className="card p-5" aria-label="Paste the request">
      <label htmlFor="req" className="font-display text-lg font-semibold">Paste the client’s message</label>
      <p className="mb-3 mt-1 text-sm text-soft">From WhatsApp, email, a DM — whatever they sent. Nothing is saved on a server.</p>
      <textarea
        id="req"
        className="field min-h-[220px] resize-y leading-7"
        placeholder="e.g. Hi, we need a modern website for our shop. Can you do it quickly? Budget is not a problem…"
        value={text}
        maxLength={MAX}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="mt-1 text-right text-xs text-soft">{text.length}/{MAX}</div>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-soft">
        <label className="btn-ghost !py-1 !text-xs cursor-pointer">
          Import thread or email file
          <input type="file" accept=".txt,.eml,.md,.csv,.log,text/plain" className="sr-only" onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return
            let t = await f.text()
            if (/^(from|to|subject|date):/im.test(t.slice(0, 600))) t = t.replace(/^[\s\S]*?\r?\n\r?\n/, '').split(/\r?\n/).filter((l) => !l.startsWith('>')).join('\n')
            setText(t.slice(0, MAX)); e.target.value = ''
          }} />
        </label>
        <span>Chat threads (“Name: message”) and .eml/.txt files are split into messages; each finding cites its message.</span>
      </div>
      <div className="mt-3">
        <span className="text-xs font-medium uppercase tracking-wide text-soft">Try an example</span>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {SAMPLES.map((s) => (
            <button key={s.name} className="btn-ghost !py-1 !text-xs" onClick={() => setText(s.text)}>{s.name}</button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <label className={`flex items-center gap-2 text-sm ${server.ai ? 'text-ink' : 'text-soft'}`} title={server.ai ? '' : 'The AI service is not reachable right now; the built-in engine will be used.'}>
          <input type="checkbox" className="h-4 w-4 accent-[#1d4f5e]" checked={useAi && server.ai} disabled={!server.ai} onChange={(e) => setUseAi(e.target.checked)} />
          Use AI analysis{server.ai ? '' : ' (unavailable)'}
        </label>
        <button className="btn-primary" disabled={busy || text.trim().length < 15} onClick={onAnalyze}>
          {busy ? 'Reading the request…' : 'Check the request'}
        </button>
      </div>
      {text.trim().length > 0 && text.trim().length < 15 && <p className="mt-2 text-xs text-soft">Paste a few more words to analyse.</p>}
    </section>
  )
}
