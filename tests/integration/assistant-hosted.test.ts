import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { AssistantService } from '../../src/assistant/service'
import type { Database } from '../../src/lib/database.types'

const url = 'https://icyepztydyuoemyyivfh.supabase.co'
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
const memberPassword = process.env.ROOMSYNC_MEMBER_PASSWORD
const adminPassword = process.env.ROOMSYNC_ADMIN_PASSWORD
if (!key || !memberPassword || !adminPassword) {
  throw new Error('Hosted assistant smoke tests need gitignored integration configuration')
}
const client = () => createClient<Database>(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
})

describe('hosted parse-booking smoke checks', () => {
  it('interprets three requests for real sessions without changing revision', async () => {
    const member = client()
    const admin = client()
    try {
      expect((await member.auth.signInWithPassword({
        email: 'arjun.spodata@example.com', password: memberPassword,
      })).error).toBeNull()
      expect((await admin.auth.signInWithPassword({
        email: 'admin.roomsync@example.com', password: adminPassword,
      })).error).toBeNull()
      const baseline = await member.from('schedule_updates').select('revision').eq('id', 1).single()
      expect(baseline.error).toBeNull()

      const first = await new AssistantService(member).analyze('Room for 6 tomorrow at 3 PM for an hour')
      expect(first).toMatchObject({ kind: 'proposal',
        proposal: { attendeeCount: 6, startTime: '15:00', durationMinutes: 60, roomName: 'Narmada' } })

      const second = await new AssistantService(admin).analyze(
        'Book Kaveri tomorrow at 10 AM for 4 people for 30 minutes')
      expect(second).toMatchObject({ kind: 'proposal',
        proposal: { attendeeCount: 4, startTime: '10:00', durationMinutes: 30, roomName: 'Kaveri' } })

      const missing = await new AssistantService(member).analyze('Please book a meeting room for six people')
      expect(missing.kind).toBe('needs_clarification')
      const after = await member.from('schedule_updates').select('revision').eq('id', 1).single()
      expect(after.data?.revision).toBe(baseline.data?.revision)
    } finally {
      await member.auth.signOut()
      await admin.auth.signOut()
    }
  }, 90_000)

  it('rejects an anonymous call before the provider', async () => {
    const anonymous = client()
    const result = await anonymous.functions.invoke('parse-booking', {
      body: { text: 'Room for 6 tomorrow at 3 PM for an hour' },
    })
    expect((result.error as { context?: { status?: number } } | null)?.context?.status).toBe(401)
  })
})
