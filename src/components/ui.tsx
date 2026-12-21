import { createContext, useContext, useState, type ReactNode } from 'react'

const InsideLayoutSection = createContext(false)

export function LayoutSectionScope({ children }: { children: ReactNode }) {
  return <InsideLayoutSection.Provider value={true}>{children}</InsideLayoutSection.Provider>
}

export function Panel({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const nested = useContext(InsideLayoutSection)
  if (nested) return <div className={className}>{children}</div>
  return <section className={`panel p-4 ${className}`}>{children}</section>
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string
  children: ReactNode
  hint?: string
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold uppercase tracking-wide text-[#6a563d]">{label}</span>
      {children}
      {hint ? <span className="block text-xs panel-muted">{hint}</span> : null}
    </label>
  )
}

export function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  onBlur,
  disabled = false,
}: {
  value: string | number
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  onBlur?: () => void
  disabled?: boolean
}) {
  return (
    <input
      type={type}
      inputMode={type === 'number' ? 'numeric' : undefined}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      disabled={disabled}
      className="min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] px-3 text-base text-[#24190f] disabled:cursor-not-allowed disabled:opacity-60"
    />
  )
}

export function Select({
  value,
  onChange,
  children,
  disabled,
}: {
  value: string
  onChange: (value: string) => void
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] px-3 py-2 text-base text-[#24190f]"
    >
      {children}
    </select>
  )
}

export function TextArea({
  value,
  onChange,
  rows = 4,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  rows?: number
  placeholder?: string
}) {
  return (
    <textarea
      value={value}
      rows={rows}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] px-3 py-2 text-base text-[#24190f]"
    />
  )
}

export function BigButton({
  children,
  onClick,
  tone = 'gold',
  disabled,
  type = 'button',
  className = '',
}: {
  children: ReactNode
  onClick?: () => void
  tone?: 'gold' | 'ember' | 'danger' | 'ok' | 'ink'
  disabled?: boolean
  type?: 'button' | 'submit'
  className?: string
}) {
  const tones = {
    gold: 'bg-[#d4b45a] text-[#24190f]',
    ember: 'bg-[#e07a32] text-[#1a120c]',
    danger: 'bg-[#c44532] text-white',
    ok: 'bg-[#3f6d4e] text-[#f3ead6]',
    ink: 'bg-[#2a231c] text-[#f3ead6] border border-[rgba(212,180,90,0.35)]',
  }
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-12 w-full rounded-xl px-4 text-base font-semibold disabled:border disabled:border-[#8a6a32] disabled:bg-[#4a4034] disabled:text-[#e6d7b8] disabled:opacity-100 ${tones[tone]} ${className}`}
    >
      {children}
    </button>
  )
}

export function Pip({ filled, onClick, label }: { filled: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`h-11 w-11 rounded-full border-2 ${
        filled ? 'border-[#a07d2c] bg-[#d4b45a]' : 'border-[#a07d2c] bg-transparent'
      }`}
    />
  )
}

export function Collapsible({
  title,
  children,
  defaultOpen = false,
  open,
  onOpenChange,
  badge,
}: {
  title: string
  children: ReactNode
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  badge?: string
}) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen)
  const isOpen = open ?? internalOpen
  return (
    <details open={isOpen} className="panel overflow-hidden">
      <summary
        className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-left font-semibold"
        onClick={(event) => {
          event.preventDefault()
          const next = !isOpen
          if (open === undefined) setInternalOpen(next)
          onOpenChange?.(next)
        }}
      >
        <span className="font-[Palatino,Georgia,serif] text-lg">{title}</span>
        <span className="flex shrink-0 items-center gap-2">
          {badge ? <span className="text-sm font-normal panel-muted">{badge}</span> : null}
          <span className="text-sm font-normal panel-muted">{isOpen ? 'Collapse' : 'Expand'}</span>
        </span>
      </summary>
      <div className="space-y-3 border-t border-[#c9b17a] px-4 py-3" hidden={!isOpen}>
        {children}
      </div>
    </details>
  )
}

export function Modal({
  title,
  children,
  onClose,
}: {
  title: string
  children: ReactNode
  onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="panel w-full max-w-lg max-h-[88vh] overflow-y-auto p-4"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id="modal-title" className="text-xl">
            {title}
          </h2>
          <button type="button" onClick={onClose} className="min-h-11 min-w-11 text-lg">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Unconfirmed({ children = 'Not yet specified' }: { children?: string }) {
  return <p className="text-sm italic panel-muted">{children}</p>
}

export function OverrideBadge({
  overridden,
  onReset,
}: {
  overridden: boolean
  onReset?: () => void
}) {
  if (!overridden) {
    return <span className="text-xs uppercase tracking-wide panel-muted">Calculated</span>
  }
  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <span className="rounded bg-[#e07a32]/20 px-2 py-0.5 font-semibold uppercase tracking-wide text-[#8a3b12]">
        Overridden
      </span>
      {onReset ? (
        <button type="button" className="min-h-11 underline" onClick={onReset}>
          Recalculate
        </button>
      ) : null}
    </span>
  )
}
