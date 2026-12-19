import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { AuthService } from '../../src/auth/service'
import type { Database } from '../../src/lib/database.types'

const url = 'https://icyepztydyuoemyyivfh.supabase.co'
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
const password = process.env.ROOMSYNC_MEMBER_PASSWORD

if (!key || !password) throw new Error('Hosted AuthService test requires gitignored integration configuration')

describe('AuthService with the real SDK', () => {
  it('restores, signs in, loads the application profile and signs out', async () => {
    const client = createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
    const service = new AuthService(client)
    const unsubscribe = service.subscribe(() => undefined)
    try {
      await vi.waitFor(() => expect(service.getSnapshot().status).toBe('unauthenticated'))
      const signedIn = await service.signIn('arjun.spodata@example.com', password)
      expect(signedIn).toMatchObject({
        status: 'authenticated',
        user: { profile: { fullName: 'Arjun Raman', role: 'member', company: { name: 'Spodata Solutions' } } },
      })
      expect(service.getSnapshot().status).toBe('authenticated')
      await service.signOut()
      expect(service.getSnapshot()).toEqual({ status: 'unauthenticated' })
      expect((await client.auth.getSession()).data.session).toBeNull()
    } finally {
      unsubscribe()
    }
  }, 20_000)
})
