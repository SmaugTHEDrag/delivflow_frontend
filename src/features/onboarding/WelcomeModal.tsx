import { useEffect, useRef } from 'react'
import { Bell, CheckSquare, FileCheck2, FolderKanban, Layers } from 'lucide-react'

interface WelcomeModalProps {
  open: boolean
  firstName?: string | null
  onGetStarted: () => void
  onSkip: () => void
}

const HIGHLIGHTS = [
  {
    icon: Layers,
    label: 'Manage Workspaces',
    detail: 'Keep teams, clients, and shared settings organized in one space.',
  },
  {
    icon: FolderKanban,
    label: 'Organize Projects',
    detail: 'Structure client work from scratch or reusable templates.',
  },
  {
    icon: FileCheck2,
    label: 'Manage Deliverables',
    detail: 'Track versions, submit work for review, and record approvals.',
  },
  {
    icon: CheckSquare,
    label: 'Review project progress',
    detail: 'Monitor approval milestones and recent activity at a glance.',
  },
  {
    icon: Bell,
    label: 'Manage invoices and notifications',
    detail: 'Issue project invoices, track payments, and stay updated.',
  },
] as const

export function WelcomeModal({
  open,
  firstName,
  onGetStarted,
  onSkip,
}: WelcomeModalProps) {
  const primaryButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    primaryButtonRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onSkip()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onSkip])

  if (!open) return null

  const trimmedName = firstName?.trim()
  const heading = trimmedName ? `Welcome to DelivFlow, ${trimmedName}` : 'Welcome to DelivFlow'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/30 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-onboarding-title"
        aria-describedby="welcome-onboarding-description"
        className="my-auto w-full max-w-lg rounded-xl border border-[#E7EDF5] bg-white p-5 shadow-xl sm:p-6"
      >
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#2563EB]">
          Quick introduction
        </p>
        <h2
          id="welcome-onboarding-title"
          className="mt-1.5 text-xl font-bold tracking-tight text-[#172033]"
        >
          {heading}
        </h2>
        <p
          id="welcome-onboarding-description"
          className="mt-1.5 text-sm leading-6 text-slate-500"
        >
          DelivFlow helps you manage client projects, approvals, and billing in one place.
        </p>

        <ul className="mt-5 space-y-3" aria-label="Core DelivFlow capabilities">
          {HIGHLIGHTS.map(({ icon: Icon, label, detail }) => (
            <li key={label} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                <Icon size={16} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#172033]">{label}</p>
                <p className="text-xs leading-5 text-slate-500">{detail}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E7EDF5] bg-white px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            Skip for Now
          </button>
          <button
            ref={primaryButtonRef}
            type="button"
            onClick={onGetStarted}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2563EB] px-4 text-sm font-semibold text-white hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            Get Started
          </button>
        </div>
      </section>
    </div>
  )
}

export default WelcomeModal
