export interface ClerkTokenOptions {
  skipCache?: boolean
}

export type ClerkTokenGetter = (options?: ClerkTokenOptions) => Promise<string | null>
export type ClerkSignOutFn = (options?: { redirectUrl?: string }) => Promise<void>

let clerkTokenGetter: ClerkTokenGetter | null = null
let clerkSignOutFn: ClerkSignOutFn | null = null

export function setClerkTokenGetter(getter: ClerkTokenGetter | null) {
  clerkTokenGetter = getter
}

export async function getClerkToken(options?: ClerkTokenOptions): Promise<string | null> {
  if (!clerkTokenGetter) {
    return null
  }
  return clerkTokenGetter(options)
}

export function setClerkSignOut(fn: ClerkSignOutFn | null) {
  clerkSignOutFn = fn
}

export async function signOutClerk(options?: { redirectUrl?: string }): Promise<void> {
  if (clerkSignOutFn) {
    await clerkSignOutFn(options)
  }
}
