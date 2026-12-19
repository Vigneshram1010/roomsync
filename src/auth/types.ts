import type { Database } from '../lib/database.types'

export type UserRole = Database['public']['Enums']['user_role']

export type ApplicationProfile = {
  id: string
  fullName: string
  role: UserRole
  company: { id: string; name: string } | null
}

export type AuthenticatedApplicationUser = {
  authId: string
  email: string
  profile: ApplicationProfile
}

export type AuthErrorKind = 'configuration' | 'invalid_credentials' | 'missing_profile' | 'expired_session' | 'network' | 'unknown'

export type AuthenticationState =
  | { status: 'loading' }
  | { status: 'unauthenticated'; error?: AuthErrorKind }
  | { status: 'authenticated'; user: AuthenticatedApplicationUser }
