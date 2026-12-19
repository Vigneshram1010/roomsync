import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { mapProfile } from '../../src/auth/profile'

const url = 'https://icyepztydyuoemyyivfh.supabase.co'
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
const memberPassword = process.env.ROOMSYNC_MEMBER_PASSWORD
const adminPassword = process.env.ROOMSYNC_ADMIN_PASSWORD

if (!key || !memberPassword || !adminPassword) {
  throw new Error('Hosted integration tests require VITE_SUPABASE_PUBLISHABLE_KEY and demo passwords in .env.integration.local')
}

const users = [
  { email: 'arjun.spodata@example.com', name: 'Arjun Raman', role: 'member', company: 'Spodata Solutions' },
  { email: 'priya.spodata@example.com', name: 'Priya Menon', role: 'member', company: 'Spodata Solutions' },
  { email: 'karthik.gofloaters@example.com', name: 'Karthik Iyer', role: 'member', company: 'GoFloaters' },
  { email: 'ananya.gofloaters@example.com', name: 'Ananya Rao', role: 'member', company: 'GoFloaters' },
  { email: 'rahul.ibm@example.com', name: 'Rahul Sharma', role: 'member', company: 'IBM' },
  { email: 'meera.ibm@example.com', name: 'Meera Krishnan', role: 'member', company: 'IBM' },
  { email: 'admin.roomsync@example.com', name: 'Vikram Narayanan', role: 'admin', company: null },
] as const

function client() {
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
}

describe('hosted Auth and RLS with ordinary user sessions', () => {
  it('denies anonymous profile RPC and table reads', async () => {
    const anon = client()
    expect((await anon.rpc('get_my_profile')).error).not.toBeNull()
    expect((await anon.from('rooms').select('id')).error).not.toBeNull()
    expect((await anon.from('schedule_updates').select('id')).error).not.toBeNull()
  })

  it('rejects invalid credentials', async () => {
    expect((await client().auth.signInWithPassword({ email: users[0].email, password: 'invalid-password' })).error).not.toBeNull()
  })

  for (const expected of users) {
    it(`enforces identity and direct table access for ${expected.email}`, async () => {
      const db = client()
      const password = expected.role === 'admin' ? adminPassword : memberPassword
      const signIn = await db.auth.signInWithPassword({ email: expected.email, password })
      expect(signIn.error).toBeNull()
      expect(signIn.data.user?.email).toBe(expected.email)
      const id = signIn.data.user?.id
      expect(id).toBeTruthy()
      if (!id) throw new Error('Auth user ID missing')

      const own = await db.from('profiles').select('id,full_name,role,company_id').eq('id', id).single()
      expect(own.error).toBeNull()
      expect(own.data?.id).toBe(id)
      const allVisible = await db.from('profiles').select('id')
      expect(allVisible.data?.map((row) => row.id)).toEqual([id])

      const rpc = await db.rpc('get_my_profile')
      expect(rpc.error).toBeNull()
      expect(rpc.data).toHaveLength(1)
      const profile = mapProfile(rpc.data?.[0])
      expect(profile).toMatchObject({ id, fullName: expected.name, role: expected.role })
      expect(profile.company?.name ?? null).toBe(expected.company)

      const rooms = await db.from('rooms').select('name')
      expect(rooms.error).toBeNull()
      expect(rooms.data).toHaveLength(5)
      const revision = await db.from('schedule_updates').select('id,revision')
      expect(revision.error).toBeNull()
      expect(revision.data).toHaveLength(1)

      for (const table of ['companies', 'bookings', 'booking_events'] as const) {
        expect((await db.from(table).select('id')).error?.code).toBe('42501')
      }
      const updateRole = await db.from('profiles').update({ role: expected.role }).eq('id', id)
      expect(updateRole.error?.code).toBe('42501')
      const updateCompany = await db.from('profiles').update({ company_id: own.data?.company_id ?? null }).eq('id', id)
      expect(updateCompany.error?.code).toBe('42501')
      expect((await db.from('profiles').insert({ id, full_name: expected.name, role: expected.role, company_id: own.data?.company_id ?? null })).error?.code).toBe('42501')
      expect((await db.from('profiles').delete().eq('id', id)).error?.code).toBe('42501')
      expect((await db.from('bookings').insert({ id: crypto.randomUUID() })).error?.code).toBe('42501')
      expect((await db.from('bookings').update({ title: 'Blocked' }).eq('id', crypto.randomUUID())).error?.code).toBe('42501')
      expect((await db.from('bookings').delete().eq('id', crypto.randomUUID())).error?.code).toBe('42501')
      expect((await db.from('booking_events').insert({ id: crypto.randomUUID() })).error?.code).toBe('42501')
      expect((await db.from('booking_events').update({ action: 'cancelled' }).eq('id', crypto.randomUUID())).error?.code).toBe('42501')
      expect((await db.from('booking_events').delete().eq('id', crypto.randomUUID())).error?.code).toBe('42501')
      expect((await db.from('schedule_updates').update({ revision: 0 }).eq('id', 1)).error?.code).toBe('42501')

      expect((await db.auth.signOut()).error).toBeNull()
      expect((await db.auth.getSession()).data.session).toBeNull()
    })
  }
})
