import type { ReactNode } from 'react'

export function PageFrame({
  children,
  maxWidth = '1180px',
}: {
  children: ReactNode
  maxWidth?: '1180px' | '980px'
}) {
  return (
    <main className={`mx-auto w-full px-5 py-7 md:px-8 md:py-8 ${maxWidth === '980px' ? 'max-w-[980px]' : 'max-w-[1180px]'}`}>
      {children}
    </main>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.14em] text-blue-600">{eyebrow}</p>
        )}
        <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-slate-950">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function Surface({
  children,
  className = '',
  id,
}: {
  children: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section id={id} className={`rounded-xl border border-slate-200/90 bg-white ${className}`}>
      {children}
    </section>
  )
}

export function StatusBadge({
  children,
  tone = 'slate',
}: {
  children: ReactNode
  tone?: 'slate' | 'blue' | 'emerald' | 'amber' | 'red'
}) {
  const classes = {
    slate: 'bg-slate-100 text-slate-600',
    blue: 'bg-blue-50 text-blue-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
  }
  return (
    <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-bold ${classes[tone]}`}>
      {children}
    </span>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <Surface className="px-6 py-12 text-center">
      <div className="mx-auto h-1 w-10 rounded-full bg-slate-200" />
      <h2 className="mt-4 text-sm font-bold text-slate-900">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </Surface>
  )
}
