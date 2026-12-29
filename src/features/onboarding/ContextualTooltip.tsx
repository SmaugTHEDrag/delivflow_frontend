import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useAppDispatch, useAppSelector } from '@/app/hooks'
import {
  dismissTip,
  registerTip,
  selectActiveTipId,
  selectOnboardingState,
  unregisterTip,
} from './onboardingSlice'
import type { OnboardingTipId } from './onboardingStorage'

interface ContextualTooltipProps {
  id: OnboardingTipId
  title: string
  description: string
  when?: boolean
  align?: 'left' | 'right'
  children?: ReactNode
  className?: string
}

export function ContextualTooltip({
  id,
  title,
  description,
  when = true,
  align = 'left',
  children,
  className = '',
}: ContextualTooltipProps) {
  const dispatch = useAppDispatch()
  const onboarding = useAppSelector(selectOnboardingState)
  const activeTipId = useAppSelector(selectActiveTipId)
  const sliceAvailable = Boolean(onboarding)
  const eligible = sliceAvailable && when

  useEffect(() => {
    if (!eligible) return
    dispatch(registerTip(id))
    return () => {
      dispatch(unregisterTip(id))
    }
  }, [dispatch, eligible, id])

  const isOpen = eligible && activeTipId === id

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dispatch(dismissTip(id))
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [dispatch, id, isOpen])

  if (!children) {
    if (!isOpen) return null
    return (
      <div
        role="region"
        aria-label={`Guidance: ${title}`}
        className={`rounded-xl border border-blue-200 bg-[#EFF6FF]/70 px-4 py-3 text-left ${className}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#172033]">{title}</p>
            <p className="mt-0.5 text-xs leading-5 text-slate-600">{description}</p>
          </div>
          <button
            type="button"
            onClick={() => dispatch(dismissTip(id))}
            className="shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold text-[#2563EB] hover:bg-blue-100/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            Got it
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={`relative inline-flex ${className}`}>
      {children}
      {isOpen && (
        <div
          role="region"
          aria-label={`Guidance: ${title}`}
          className={`absolute top-full z-30 mt-2 w-64 max-w-[calc(100vw-2.5rem)] rounded-xl border border-blue-200 bg-white p-3.5 text-left shadow-lg ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-bold text-[#172033]">{title}</p>
            <button
              type="button"
              aria-label={`Dismiss ${title} tip`}
              onClick={() => dispatch(dismissTip(id))}
              className="-mr-1 -mt-1 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-600">{description}</p>
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={() => dispatch(dismissTip(id))}
              className="rounded-md bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#2563EB] hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default ContextualTooltip
