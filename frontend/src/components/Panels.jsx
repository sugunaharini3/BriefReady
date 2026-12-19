import { useState } from 'react'
import { countsOf } from '../engine/thread.js'

export function ReplyPanel({ versions, onApply, lastChanges }) {
  const [reply, setReply] = useState('')
  return (
    <div>
      <p className="mb-3 text-sm text-soft">
        Paste what the client wrote back. BriefReady closes the questions it answers (with the new quote as evidence), flags anything that contradicts earlier details, and records a new version.
      </p>
      <textarea className="field min-h-[130px]" placeholder="e.g. Deadline is 30 December. Budget ₹40,000. About 6 pages, blue and white colours." value={reply} onChange={(e) => setReply(e.target.value)} aria-label="Client reply" />
      <div className="mt-2 flex justify-end">
        <button className="btn-primary" disabled={reply.trim().length < 5} onClick={() => { onApply(reply); setReply('') }}>Apply client’s reply</button>
      </div>
      {lastChanges && (
        <div className="mt-4 rounded-lg border border-rule bg-paper/60 p-3">
          <h4 className="text-sm font-semibold">What changed</h4>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">{lastChanges.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </div>
      )}
      <h3 className="mb-2 mt-6 font-display text-lg font-semibold">Version history</h3>
      <ol className="space-y-2">
        {[...versions].reverse().map((v) => (
          <li key={v.id} className="rounded-lg border border-rule bg-card p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b>{v.label}</b>
              <span className="text-xs text-soft">{new Date(v.at).toLocaleTimeString()}</span>
            </div>
            <p className="text-soft"><b className="text-ok">{v.counts[0]}</b> confirmed · <b className="text-warn">{v.counts[1]}</b> unclear · <b className="text-gap">{v.counts[2]}</b> missing</p>
            {v.changes?.length > 0 && <ul className="mt-1 list-disc pl-5 text-xs text-soft">{v.changes.slice(0, 6).map((c, i) => <li key={i}>{c}</li>)}</ul>}
          </li>
        ))}
      </ol>
    </div>
  )
}

export function ProjectsPanel({ projects, onOpen, onDelete, onClose, onRestore }) {
  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-ink/40 p-4" role="dialog" aria-label="Saved projects" onClick={onClose}>
      <div className="card max-h-[80vh] w-full max-w-xl overflow-auto p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Saved projects</h2>
          <button className="btn-ghost !py-1" onClick={onClose}>Close</button>
        </div>
        {projects.length === 0 && <p className="text-sm text-soft">Nothing saved yet. Analyse a request and press Save.</p>}
        <ul className="space-y-3">
          {projects.map((p) => (
            <li key={p.id} className="rounded-lg border border-rule p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <b className="block truncate">{p.name}</b>
                  <span className="text-xs text-soft">{p.versions.length} saved version{p.versions.length === 1 ? '' : 's'} · latest {new Date(p.versions[p.versions.length - 1].at).toLocaleString()}</span>
                </div>
                <div className="flex gap-2">
                  <button className="btn-primary !py-1" onClick={() => onOpen(p)}>Open</button>
                  <button className="btn-ghost !py-1" onClick={() => onDelete(p.id)}>Delete</button>
                </div>
              </div>
              {p.versions.length > 1 && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer text-teal">Version history</summary>
                  <ul className="mt-1 space-y-1">
                    {p.versions.map((v, i) => (
                      <li key={i} className="flex items-center justify-between text-xs text-soft">
                        <span>v{i + 1} · {new Date(v.at).toLocaleString()} · {countsOf(v.snap.items).join('/')}</span>
                        <button className="font-semibold text-teal underline" onClick={() => onRestore(p, i)}>Restore</button>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-soft">Saved in this browser only. Use “Share link” to give someone a read-only copy.</p>
      </div>
    </div>
  )
}

export function SharedView({ data }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-soft">Shared brief · read only · BriefReady</p>
      <h1 className="font-display text-3xl font-semibold">{data.p || 'Project'} brief</h1>
      <p className="mb-4 mt-1 text-sm text-soft"><b className="text-ok">{data.c[0]}</b> confirmed · <b className="text-warn">{data.c[1]}</b> unclear · <b className="text-gap">{data.c[2]}</b> missing</p>
      <div className="mb-4 flex gap-2">
        <button className="btn-primary" onClick={() => navigator.clipboard?.writeText(data.b)}>Copy brief</button>
        <a className="btn-ghost" href={window.location.pathname}>Open BriefReady</a>
      </div>
      <pre className="card whitespace-pre-wrap p-5 font-mono text-[13px] leading-6">{data.b}</pre>
    </div>
  )
}
