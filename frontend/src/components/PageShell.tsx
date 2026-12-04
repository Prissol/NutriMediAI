import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { Screen } from './Screen'

export function PageShell({
  title,
  subtitle,
  onBack,
  backLabel = 'Back',
  action,
  children,
  className = '',
  rail = 'wide',
}: {
  title: string
  subtitle?: string
  onBack?: () => void
  backLabel?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  rail?: 'default' | 'hub' | 'wide' | 'narrow'
}) {
  return (
    <Screen rail={rail} className={className}>
      <div className="mb-3 flex items-center justify-between gap-2">
        {onBack ? (
          <button type="button" onClick={onBack} className="nm-btn-ghost -ml-2 shrink-0">
            ‹ {backLabel}
          </button>
        ) : (
          <span />
        )}
        {action}
      </div>
      <header>
        <h1 className="nm-title">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-sm leading-relaxed text-mute">{subtitle}</p> : null}
      </header>
      <div className="mt-5 flex flex-col gap-3">{children}</div>
    </Screen>
  )
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="nm-label px-1 pt-2">{children}</p>
}

export function MenuGroup({ children }: { children: ReactNode }) {
  return <div className="overflow-hidden rounded-[22px] bg-white shadow-card divide-y divide-ink/[0.06]">{children}</div>
}

export function MenuRow({
  title,
  hint,
  icon,
  tint = '#EDE9FE',
  onClick,
  trailing,
  danger,
}: {
  title: string
  hint?: string
  icon?: ReactNode
  tint?: string
  onClick?: () => void
  trailing?: ReactNode
  danger?: boolean
}) {
  const content = (
    <>
      {icon ? (
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink"
          style={{ background: tint }}
          aria-hidden
        >
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 text-left">
        <span className={`block text-[15px] font-semibold ${danger ? 'text-red-600' : 'text-ink'}`}>{title}</span>
        {hint ? <span className="mt-0.5 block truncate text-[12px] text-mute">{hint}</span> : null}
      </span>
      {trailing}
      {onClick && !trailing ? <span className="text-mute">›</span> : null}
    </>
  )

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-3.5 py-3.5 text-left active:bg-mist/80">
        {content}
      </button>
    )
  }

  return <div className="flex w-full items-center gap-3 px-3.5 py-3.5">{content}</div>
}

export function ToggleRow({
  label,
  description,
  on,
  onChange,
  disabled,
}: {
  label: string
  description?: string
  on: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="flex w-full items-center gap-3 px-3.5 py-3.5 text-left disabled:opacity-50"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink">{label}</span>
        {description ? <span className="mt-0.5 block text-[12px] leading-relaxed text-mute">{description}</span> : null}
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-motion ease-out ${
          on ? 'bg-lavender' : 'bg-ink/15'
        }`}
        aria-hidden
      >
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform duration-motion ease-out ${
            on ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="nm-label">{label}</span>
      {hint ? <span className="mt-0.5 block text-[11px] text-mute">{hint}</span> : null}
      <div className="mt-1.5">{children}</div>
    </label>
  )
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-2xl border border-ink/[0.06] bg-white px-3.5 py-3 text-[15px] text-ink outline-none shadow-card placeholder:text-mute focus:border-lavender/40 ${props.className || ''}`}
    />
  )
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`w-full rounded-2xl border border-ink/[0.06] bg-white px-3.5 py-3 text-[15px] text-ink outline-none shadow-card placeholder:text-mute focus:border-lavender/40 ${props.className || ''}`}
    />
  )
}

export function StatusBanner({
  tone = 'info',
  title,
  body,
}: {
  tone?: 'info' | 'warn' | 'success' | 'error'
  title: string
  body?: string
}) {
  const styles = {
    info: 'bg-lavender-soft/60 text-ink border-lavender/20',
    warn: 'bg-amber-50 text-ink border-amber-200',
    success: 'bg-emerald-50 text-ink border-emerald-200',
    error: 'bg-rose-50 text-ink border-rose-200',
  } as const
  return (
    <div className={`rounded-2xl border px-3.5 py-3 ${styles[tone]}`}>
      <p className="text-sm font-semibold">{title}</p>
      {body ? <p className="mt-1 text-[13px] leading-relaxed text-mute">{body}</p> : null}
    </div>
  )
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <div className="rounded-card bg-white px-4 py-8 text-center shadow-card">
      <p className="text-sm font-semibold text-ink">{title}</p>
      {body ? <p className="mt-1 text-[13px] text-mute">{body}</p> : null}
    </div>
  )
}
