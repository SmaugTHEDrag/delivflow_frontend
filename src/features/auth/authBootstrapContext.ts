import { createContext, useContext } from 'react'

interface AuthBootstrapContextValue {
  retrySession: () => void
  isRestoring: boolean
}

export const AuthBootstrapContext = createContext<AuthBootstrapContextValue>({
  retrySession: () => undefined,
  isRestoring: false,
})

export function useAuthBootstrap() {
  return useContext(AuthBootstrapContext)
}
