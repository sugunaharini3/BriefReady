import { useState } from 'react'
import { copyText, download } from '../util.js'
import { PRI, IconBtn, XIcon } from './ui.jsx'
import { checklistToText, questionsToText } from '../engine/generate.js'

function useCopy(notify) {
  return async (text, what) => notify((await copyText(text)) ? `${what} copied` : 'Could not copy — select the text and press Ctrl+C')
}

export function BriefTab({ onPrint, briefText, draft, stale, onEdit, onRegenerate, notify }) {
  const copy = useCopy(notify)
  const rows = Math.min(40, Math.max(18, briefText.split('\n').length + 1))
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className="btn-primary" onClick={() => copy(briefText, 'Brief')}>Copy brief</button>
        <button className="btn-ghost" onClick={() => download('project-brief.md', briefText)}>Download .md</button>
        <button className="btn-ghost" onClick={onPrint}>Print / save as PDF</button>
        {draft && <button className="btn-ghost" onClick={onRegenerate}>Discard edits &amp; regenerate</button>}
        <span className="ml-auto text-xs text-soft">{draft ? 'Edited by you' : 'Generated — edit anything below'}</span>
      </div>
      {stale && (
        <div className="mb-3 rounded-lg border border-warn/40 bg-warn-bg/60 p-3 text-sm text-warn">
          You changed findings, questions or the checklist after editing this brief. Your text is kept as is.{' '}
          <button className="font-semibold underline" onClick={onRegenerate}>Regenerate from the current findings</button> to bring it up to date.
        </div>
      )}
      <textarea
        aria-label="Project brief"
        className="field font-mono !text-[13px] leading-6"
        rows={rows}
        value={briefText}
        spellCheck={false}
        onChange={(e) => onEdit(e.target.value)}
      />
    </div>
  )
}

export function ChecklistTab({ checklist, onToggle, onText, onRemove, onAdd, notify }) {
  const copy = useCopy(notify)
  const [draft, setDraft] = useState('')
  const sections = [
    ['request', 'From the request', 'Only things the client actually asked for.'],
    ['settle', 'To settle before starting', 'Open decisions turned into tasks.'],
    ['custom', 'Added by you', ''],
  ]
  const done = checklist.filter((c) => c.done).length
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button className="btn-primary" onClick={() => copy(checklistToText(checklist), 'Checklist')}>Copy checklist</button>
        <span className="ml-auto text-sm text-soft">{done} of {checklist.length} done</span>
      </div>
      {sections.map(([g, name, hint]) => {
        const list = checklist.filter((c) => c.group === g)
        if (!list.length) return null
        return (
          <section key={g} className="mb-5">
            <h3 className="font-display text-lg font-semibold">{name}</h3>
            {hint && <p className="mb-2 text-sm text-soft">{hint}</p>}
            <ul className="space-y-1.5">
              {list.map((c) => (
                <li key={c.id} className="flex items-center gap-2.5 rounded-lg border border-rule bg-card px-3 py-1.5">
                  <input type="checkbox" className="h-4 w-4 shrink-0 accent-[#1d4f5e]" checked={!!c.done} onChange={() => onToggle(c.id)} aria-label={`Done: ${c.text}`} />
                  <input
                    className={`min-w-0 flex-1 bg-transparent py-1 text-sm focus:outline-none ${c.done ? 'text-soft line-through' : ''}`}
                    value={c.text}
                    onChange={(e) => onText(c.id, e.target.value)}
                    aria-label="Checklist item"
                  />
                  <IconBtn label="Remove item" onClick={() => onRemove(c.id)} danger><XIcon /></IconBtn>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (draft.trim()) { onAdd(draft.trim()); setDraft('') }
        }}
      >
        <input className="field" placeholder="Add your own item…" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button className="btn-ghost" type="submit">Add</button>
      </form>
    </div>
  )
}

export function QuestionsTab({ questions, onText, onPri, onRemove, onAdd, notify }) {
  const copy = useCopy(notify)
  const [draft, setDraft] = useState('')
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className="btn-primary" onClick={() => copy(questionsToText(questions), 'Questions')}>Copy all questions</button>
        <span className="ml-auto text-sm text-soft">{questions.length} questions, most important first</span>
      </div>
      <p className="mb-4 text-sm text-soft">Vague words that share a topic are asked once, quoting the client. Edit any question before you send it.</p>
      <ol className="space-y-2.5">
        {questions.map((q, n) => (
          <li key={q.id} className="rounded-lg border border-rule bg-card p-3">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="font-mono text-xs text-soft">{String(n + 1).padStart(2, '0')}</span>
              <select
                aria-label="Priority"
                value={q.pri}
                onChange={(e) => onPri(q.id, e.target.value)}
                className={`rounded-full border-0 py-0.5 pl-2.5 pr-7 text-xs font-medium focus:ring-2 focus:ring-teal ${PRI[q.pri].chip}`}
              >
                <option value="high">Ask first</option>
                <option value="medium">Should ask</option>
                <option value="low">If convenient</option>
              </select>
              {q.short && <span className="truncate text-xs text-soft">{q.short}</span>}
              <span className="ml-auto flex gap-1">
                <button className="rounded-md px-2 py-1 text-xs font-medium text-teal hover:bg-paper" onClick={() => copy(q.text, 'Question')}>Copy</button>
                <IconBtn label="Remove question" onClick={() => onRemove(q.id)} danger><XIcon /></IconBtn>
              </span>
            </div>
            <textarea
              className="field !border-transparent !bg-transparent !px-0 !py-0 text-[15px] leading-relaxed focus:!border-rule focus:!bg-card focus:!px-3 focus:!py-2"
              rows={Math.max(2, Math.ceil(q.text.length / 70))}
              value={q.text}
              onChange={(e) => onText(q.id, e.target.value)}
              aria-label={`Question ${n + 1}`}
            />
          </li>
        ))}
      </ol>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (draft.trim()) { onAdd(draft.trim()); setDraft('') }
        }}
      >
        <input className="field" placeholder="Add your own question…" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button className="btn-ghost" type="submit">Add</button>
      </form>
    </div>
  )
}
