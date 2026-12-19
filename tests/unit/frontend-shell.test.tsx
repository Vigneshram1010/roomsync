import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { AppView } from '../../src/App'
import type { AuthenticatedApplicationUser, AuthErrorKind } from '../../src/auth/types'

vi.mock('../../src/lib/supabase', () => ({ getSupabaseClient: () => ({ ok: true, client: {} }) }))

const idle = async () => undefined
const member: AuthenticatedApplicationUser = {
  authId: '30000000-0000-4000-8000-000000000001', email: 'arjun.spodata@example.com',
  profile: { id: '30000000-0000-4000-8000-000000000001', fullName: 'Arjun Raman',
    role: 'member', company: { id: '10000000-0000-4000-8000-000000000001', name: 'Spodata Solutions' } },
}

const view = (user: AuthenticatedApplicationUser) => renderToStaticMarkup(
  <AppView auth={{ status: 'authenticated', user }} loginAttempted={false} onSignIn={idle} onSignOut={idle} />,
)

describe('protected shell and error states', () => {
  it('renders verified member identity, navigation and sign-out only after authentication', () => {
    const html = view(member)
    expect(html).toContain('Arjun Raman')
    expect(html).toContain('Spodata Solutions')
    expect(html).toContain('Member')
    expect(html).toContain('Primary navigation')
    expect(html).toContain('Mobile navigation')
    expect(html).toContain('Sign out')
    expect(html).not.toContain('Admin history')
  })

  it('renders admin identity without inventing a company or exposing an unfinished admin feature', () => {
    const html = view({ ...member, profile: { ...member.profile, fullName: 'Vikram Narayanan', role: 'admin', company: null } })
    expect(html).toContain('Vikram Narayanan')
    expect(html).toContain('Centre admin')
    expect(html).toContain('RoomSync centre')
    expect(html).not.toContain('Admin history')
  })

  it.each(['configuration', 'network', 'missing_profile'] as AuthErrorKind[])(
    'announces %s errors without protected content', (error) => {
      const html = renderToStaticMarkup(<AppView auth={{ status: 'unauthenticated', error }} loginAttempted={false} onSignIn={idle} onSignOut={idle} />)
      expect(html).toContain('role="alert"')
      expect(html).not.toContain('Your workspace')
      expect(html).not.toContain('My bookings')
    },
  )
})
