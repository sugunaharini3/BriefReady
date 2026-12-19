import { LABELS, IconBtn, XIcon } from './ui.jsx'

function Card({ it, active, setActiveId, onLabel, onNote, onRemove }) {
  const L = LABELS[it.label]
  return (
    <li
      id={`card-${it.id}`}
      onMouseEnter={() => setActiveId(it.id)}
      onMouseLeave={() => setActiveId(null)}
      className={`rounded-lg border bg-card p-3.5 transition-shadow ${active ? 'border-teal shadow-[0_0_0_2px_rgba(29,79,94,.25)]' : 'border-rule'} ${it.label === 'missing' ? 'border-dashed' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-[15px] font-semibold leading-snug">{it.title}</h4>
          {(it.msg || it.reply) && (
            <span className="mt-1 inline-block rounded bg-paper px-1.5 py-0.5 text-[11px] text-soft">
              {it.reply ? `From client reply ${it.reply}` : `Message ${it.msg} · ${it.speaker}`}{it.conflict ? ' · contradicted later' : ''}
            </span>
          )}
          {it.quote && (
            <blockquote className={`mt-1.5 border-l-[3px] pl-3 font-display text-[15px] italic ${it.verified ? 'border-rule text-ink/80' : 'border-gap text-gap'}`}>
              “{it.quote}”
            </blockquote>
          )}
          <p className="mt-1.5 text-sm leading-relaxed text-soft">{it.reason}</p>
          {!it.verified && (
            <p className="mt-1.5 text-xs font-medium text-gap">Quote could not be found in the request. Check this one by hand.</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <select
            aria-label={`Label for ${it.title}`}
            value={it.label}
            onChange={(e) => onLabel(it.id, e.target.value)}
            className={`rounded-full border-0 py-1 pl-2.5 pr-7 text-xs font-medium focus:ring-2 focus:ring-teal ${L.chip}`}
          >
            <option value="confirmed">Confirmed</option>
            <option value="unclear">Unclear</option>
            <option value="missing">Missing</option>
          </select>
          <IconBtn label="Remove this finding" onClick={() => onRemove(it.id)} danger><XIcon /></IconBtn>
        </div>
      </div>
      {it.label !== 'confirmed' && (
        <input
          className="field mt-2.5 !py-1.5 text-[13px]"
          placeholder="Client’s answer, once you have it (goes into the brief)"
          value={it.note || ''}
          onChange={(e) => onNote(it.id, e.target.value)}
          aria-label={`Client answer for ${it.title}`}
        />
      )}
      {it.label === 'confirmed' && it.note && <p className="mt-2 text-xs text-soft">Note: {it.note}</p>}
    </li>
  )
}

export default function Findings({ items, activeId, setActiveId, onLabel, onNote, onRemove }) {
  const groups = ['confirmed', 'unclear', 'missing']
  const blurb = {
    confirmed: 'Said outright. Safe to build the brief on, still worth a glance.',
    unclear: 'The client wrote something, but it can be read more than one way.',
    missing: 'Never mentioned. Nothing is assumed here; these become questions.',
  }
  return (
    <div className="space-y-7">
      {groups.map((g) => {
        const list = items.filter((i) => i.label === g)
        const L = LABELS[g]
        return (
          <section key={g} aria-label={L.name}>
            <div className="mb-2 flex items-baseline gap-2.5">
              <span className={`h-2.5 w-2.5 translate-y-px rounded-full ${L.dot}`} />
              <h3 className="font-display text-lg font-semibold">{L.name}</h3>
              <span className="text-sm text-soft">{list.length}</span>
              <span className="hidden text-sm text-soft sm:inline">· {blurb[g]}</span>
            </div>
            {list.length === 0 ? (
              <p className="rounded-lg border border-dashed border-rule p-3 text-sm text-soft">
                {g === 'confirmed' ? 'Nothing in this request is stated clearly enough to confirm.' : 'Nothing here.'}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {list.map((it) => (
                  <Card key={it.id} it={it} active={activeId === it.id} setActiveId={setActiveId} onLabel={onLabel} onNote={onNote} onRemove={onRemove} />
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
