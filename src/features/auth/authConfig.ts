export type AuthMode = 'keycloak' | 'clerk'

const rawAuthMode = (import.meta.env.VITE_AUTH_MODE || 'keycloak').trim().toLowerCase()

export const AUTH_MODE: AuthMode = rawAuthMode === 'clerk' ? 'clerk' : 'keycloak'
export const IS_CLERK_AUTH = AUTH_MODE === 'clerk'
export const CLERK_PUBLISHABLE_KEY = (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || '').trim()
export const CLERK_JWT_TEMPLATE = (import.meta.env.VITE_CLERK_JWT_TEMPLATE || 'delivflow-api').trim()
