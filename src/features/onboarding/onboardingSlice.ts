import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import {
  DEFAULT_ONBOARDING_PREFERENCES,
  ONBOARDING_TIP_PRIORITY,
  saveOnboardingPreferences,
  type OnboardingTipId,
  type PersistedOnboardingPreferences,
} from './onboardingStorage'

export interface OnboardingState extends PersistedOnboardingPreferences {
  userKey: string | null
  welcomeOpen: boolean
  registeredTips: OnboardingTipId[]
}

const initialState: OnboardingState = {
  ...DEFAULT_ONBOARDING_PREFERENCES,
  userKey: null,
  welcomeOpen: false,
  registeredTips: [],
}

function persistCurrent(state: OnboardingState) {
  if (!state.userKey) return
  saveOnboardingPreferences(state.userKey, {
    welcomeHandled: state.welcomeHandled,
    checklistDismissed: state.checklistDismissed,
    skipped: state.skipped,
    dismissedTips: state.dismissedTips,
  })
}

const onboardingSlice = createSlice({
  name: 'onboarding',
  initialState,
  reducers: {
    hydrateOnboarding(
      state,
      action: PayloadAction<{
        userKey: string
        preferences: PersistedOnboardingPreferences
      }>,
    ) {
      state.userKey = action.payload.userKey
      state.welcomeHandled = action.payload.preferences.welcomeHandled
      state.checklistDismissed = action.payload.preferences.checklistDismissed
      state.skipped = action.payload.preferences.skipped
      state.dismissedTips = action.payload.preferences.dismissedTips
      state.welcomeOpen = false
    },
    resetOnboardingSession(state) {
      state.userKey = null
      state.welcomeHandled = false
      state.checklistDismissed = false
      state.skipped = false
      state.dismissedTips = []
      state.welcomeOpen = false
      state.registeredTips = []
    },
    setWelcomeOpen(state, action: PayloadAction<boolean>) {
      state.welcomeOpen = action.payload
    },
    startOnboarding(state) {
      state.welcomeHandled = true
      state.checklistDismissed = false
      state.skipped = false
      state.welcomeOpen = false
      persistCurrent(state)
    },
    skipOnboarding(state) {
      state.welcomeHandled = true
      state.checklistDismissed = true
      state.skipped = true
      state.welcomeOpen = false
      persistCurrent(state)
    },
    dismissChecklist(state) {
      state.welcomeHandled = true
      state.checklistDismissed = true
      persistCurrent(state)
    },
    reopenChecklist(state) {
      state.welcomeHandled = true
      state.checklistDismissed = false
      state.skipped = false
      state.welcomeOpen = false
      persistCurrent(state)
    },
    registerTip(state, action: PayloadAction<OnboardingTipId>) {
      if (!state.registeredTips.includes(action.payload)) {
        state.registeredTips.push(action.payload)
      }
    },
    unregisterTip(state, action: PayloadAction<OnboardingTipId>) {
      state.registeredTips = state.registeredTips.filter((id) => id !== action.payload)
    },
    dismissTip(state, action: PayloadAction<OnboardingTipId>) {
      if (!state.dismissedTips.includes(action.payload)) {
        state.dismissedTips.push(action.payload)
        persistCurrent(state)
      }
    },
  },
})

export const {
  hydrateOnboarding,
  resetOnboardingSession,
  setWelcomeOpen,
  startOnboarding,
  skipOnboarding,
  dismissChecklist,
  reopenChecklist,
  registerTip,
  unregisterTip,
  dismissTip,
} = onboardingSlice.actions

type MaybeOnboardingRootState = {
  onboarding?: OnboardingState
}

export function selectOnboardingState(state: MaybeOnboardingRootState): OnboardingState | undefined {
  return state.onboarding
}

export function selectActiveTipId(state: MaybeOnboardingRootState): OnboardingTipId | null {
  const onboarding = state.onboarding
  if (!onboarding || !onboarding.userKey) return null
  if (onboarding.welcomeOpen || !onboarding.welcomeHandled || onboarding.skipped) return null

  for (const tipId of ONBOARDING_TIP_PRIORITY) {
    if (
      onboarding.registeredTips.includes(tipId)
      && !onboarding.dismissedTips.includes(tipId)
    ) {
      return tipId
    }
  }
  return null
}

export default onboardingSlice.reducer
