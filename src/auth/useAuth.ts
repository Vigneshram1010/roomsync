import { useSyncExternalStore } from 'react'
import { getSupabaseClient } from '../lib/supabase'
import { AuthService } from './service'
import type { AuthenticationState } from './types'

let service: AuthService | null = null
const configurationState: AuthenticationState = { status: 'unauthenticated', error: 'configuration' }

export function getAuthService(): AuthService | null {
  const result = getSupabaseClient()
  if (!result.ok) return null
  service ??= new AuthService(result.client)
  return service
}

export function useAuth(): AuthenticationState {
  const auth = getAuthService()
  return useSyncExternalStore(
    auth?.subscribe ?? (() => () => undefined),
    auth?.getSnapshot ?? (() => configurationState),
    () => ({ status: 'loading' }),
  )
}
