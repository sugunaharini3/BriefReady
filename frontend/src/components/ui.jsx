export const LABELS = {
  confirmed: { name: 'Confirmed', chip: 'bg-ok-bg text-ok', dot: 'bg-ok', text: 'text-ok' },
  unclear: { name: 'Unclear', chip: 'bg-warn-bg text-warn', dot: 'bg-warn', text: 'text-warn' },
  missing: { name: 'Missing', chip: 'bg-gap-bg text-gap', dot: 'bg-gap', text: 'text-gap' },
}

export const PRI = {
  high: { name: 'Ask first', chip: 'bg-gap-bg text-gap' },
  medium: { name: 'Should ask', chip: 'bg-warn-bg text-warn' },
  low: { name: 'If convenient', chip: 'bg-paper text-soft border border-rule' },
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#1d4f5e" />
        <path d="M9 8v16M9 8h4M9 24h4M23 8v16M23 8h-4M23 24h-4" stroke="#f5f0e6" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M12.5 16.2l2.6 2.6 4.6-5.2" stroke="#fbe6ac" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="font-display text-xl font-semibold tracking-tight">BriefReady</span>
    </div>
  )
}

export function IconBtn({ label, onClick, children, danger }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid h-7 w-7 shrink-0 place-items-center rounded-md text-soft hover:bg-paper ${danger ? 'hover:text-gap' : 'hover:text-ink'} focus:outline-none focus-visible:ring-2 focus-visible:ring-teal`}
    >
      {children}
    </button>
  )
}

export const XIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M3 3l8 8M11 3l-8 8" />
  </svg>
)
