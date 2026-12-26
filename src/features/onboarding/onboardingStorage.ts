export type OnboardingTipId =
  | 'workspace-nav'
  | 'project-creation'
  | 'project-overview'
  | 'deliverables'
  | 'notifications'
  | 'invoices'

export const ONBOARDING_TIP_PRIORITY: readonly OnboardingTipId[] = [
  'project-creation',
  'project-overview',
  'deliverables',
  'invoices',
  'workspace-nav',
  'notifications',
] as const

export interface PersistedOnboardingPreferences {
  welcomeHandled: boolean
  checklistDismissed: boolean
  skipped: boolean
  dismissedTips: OnboardingTipId[]
}

const STORAGE_PREFIX = 'delivflow.onboarding.v1:'

const VALID_TIP_IDS = new Set<string>(ONBOARDING_TIP_PRIORITY)

export const DEFAULT_ONBOARDING_PREFERENCES: PersistedOnboardingPreferences = {
  welcomeHandled: false,
  checklistDismissed: false,
  skipped: false,
  dismissedTips: [],
}

export function onboardingStorageKey(userKey: string): string {
  return `${STORAGE_PREFIX}${userKey}`
}

export function loadOnboardingPreferences(userKey: string): PersistedOnboardingPreferences {
  try {
    const raw = window.localStorage.getItem(onboardingStorageKey(userKey))
    if (!raw) return DEFAULT_ONBOARDING_PREFERENCES
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_ONBOARDING_PREFERENCES
    }
    const record = parsed as Record<string, unknown>
    const dismissedTips = Array.isArray(record.dismissedTips)
      ? record.dismissedTips.filter(
          (item): item is OnboardingTipId => typeof item === 'string' && VALID_TIP_IDS.has(item),
        )
      : []
    return {
      welcomeHandled: record.welcomeHandled === true,
      checklistDismissed: record.checklistDismissed === true,
      skipped: record.skipped === true,
      dismissedTips: Array.from(new Set(dismissedTips)),
    }
  } catch {
    return DEFAULT_ONBOARDING_PREFERENCES
  }
}

export function saveOnboardingPreferences(
  userKey: string,
  preferences: PersistedOnboardingPreferences,
): void {
  try {
    window.localStorage.setItem(
      onboardingStorageKey(userKey),
      JSON.stringify(preferences),
    )
  } catch {
    // Ignore storage quota or private mode errors gracefully.
  }
}
