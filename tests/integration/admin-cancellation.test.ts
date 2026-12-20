import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { BookingService } from '../../src/booking/service'
import type { Database } from '../../src/lib/database.types'

const url = 'https://icyepztydyuoemyyivfh.supabase.co'
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
const memberPassword = process.env.ROOMSYNC_MEMBER_PASSWORD
const adminPassword = process.env.ROOMSYNC_ADMIN_PASSWORD
if (!key || !memberPassword || !adminPassword) throw new Error('Ignored hosted test configuration is required')

const prefix = `ROOMSYNC_ADMIN_CANCEL_${crypto.randomUUID()}_`
const ledgerPath = 'context/ADMIN_CANCELLATION_FIXTURE_LEDGER.json'
const fixtureIds: string[] = []
const sessions: SupabaseClient<Database>[] = []
const roomId = '20000000-0000-4000-8000-000000000001'
const day = '2037-03-13'
const at = (hour: string) => `${day}T${hour}:00+05:30`
const saveLedger = () => {
  mkdirSync('context', { recursive: true })
  writeFileSync(ledgerPath, JSON.stringify({ prefix, day, fixtureIds }, null, 2))
}

async function signIn(email: string, password: string) {
  const client = createClient<Database>(url, key!, { auth: { persistSession: false, autoRefreshToken: false } })
  const result = await client.auth.signInWithPassword({ email, password })
  expect(result.error).toBeNull()
  sessions.push(client)
  return { id: result.data.user!.id, client, booking: new BookingService(client) }
}

describe('hosted Centre Admin cancellation', () => {
  let owner: Awaited<ReturnType<typeof signIn>>
  let colleague: Awaited<ReturnType<typeof signIn>>
  let admin: Awaited<ReturnType<typeof signIn>>

  beforeAll(async () => {
    saveLedger()
    ;[owner, colleague, admin] = await Promise.all([
      signIn('arjun.spodata@example.com', memberPassword),
      signIn('priya.spodata@example.com', memberPassword),
      signIn('admin.roomsync@example.com', adminPassword),
    ])
  }, 30_000)

  afterAll(async () => {
    if (fixtureIds.length) {
      if (fixtureIds.some((id) => !/^[0-9a-f-]{36}$/.test(id))) throw new Error('Invalid fixture ID')
      const ids = fixtureIds.map((id) => `'${id}'`).join(',')
      const sqlPath = 'context/ADMIN_CANCELLATION_TEST_CLEANUP.sql'
      writeFileSync(sqlPath, `begin;
do $$ begin
  if (select count(*) from public.bookings where id in (${ids})) <> ${fixtureIds.length} or
     (select count(*) from public.bookings where id in (${ids})
       and title like '${prefix}%'
       and (starts_at at time zone 'Asia/Kolkata')::date = date '${day}') <> ${fixtureIds.length} or
     exists (select 1 from public.booking_events where booking_id in (${ids})
       and action not in ('created', 'cancelled')) then
    raise exception 'Exact fixture inspection failed; cleanup aborted';
  end if;
end $$;
delete from public.booking_events where booking_id in (${ids});
delete from public.bookings where id in (${ids});
commit;
select (select count(*) from public.bookings where id in (${ids})) as fixture_bookings,
  (select count(*) from public.booking_events where booking_id in (${ids})) as fixture_events,
  (select revision from public.schedule_updates where id=1) as revision;
`)
      const output = execFileSync(process.execPath,
        ['node_modules/supabase/dist/supabase.js', 'db', 'query', '--remote', '--file', sqlPath, '--yes'],
        { encoding: 'utf8', timeout: 30_000 })
      if (!output.includes('"fixture_bookings": 0') || !output.includes('"fixture_events": 0')) {
        throw new Error(`Fixture cleanup verification failed; use ${ledgerPath}`)
      }
    }
    for (const session of sessions) await session.auth.signOut()
  }, 30_000)

  it('keeps member ownership, allows admin cancellation, and records each actual actor', async () => {
    const create = async (label: string, start: string, end: string) => {
      const result = await owner.booking.create({ roomId, title: prefix + label, attendeeCount: 2,
        startsAt: at(start), endsAt: at(end) })
      expect(result.ok).toBe(true)
      if (!result.ok) throw new Error(`Fixture creation failed: ${result.code}`)
      fixtureIds.push(result.value.booking_id)
      saveLedger()
      return result.value.booking_id
    }
    const adminTarget = await create('ADMIN_TARGET', '10:00', '10:30')
    const memberTarget = await create('MEMBER_TARGET', '11:00', '11:30')
    const schedule = await admin.booking.daySchedule(day)
    expect(schedule.ok && schedule.value.find((row) => row.booking_id === adminTarget))
      .toMatchObject({ can_cancel: true, booked_by: owner.id })

    expect(await colleague.booking.cancel(adminTarget)).toMatchObject({ ok: false, code: 'unavailable' })
    expect(await owner.booking.cancel(memberTarget)).toMatchObject({ ok: true })
    expect(await admin.booking.cancel(adminTarget)).toMatchObject({ ok: true })
    expect(await admin.booking.cancel(adminTarget)).toMatchObject({ ok: false, code: 'already_cancelled' })

    const mine = await owner.booking.myBookings()
    expect(mine.ok).toBe(true)
    if (!mine.ok) throw new Error('Personal booking verification failed')
    expect(mine.value.find((row) => row.booking_id === adminTarget))
      .toMatchObject({ status: 'cancelled', cancelled_by: admin.id })
    expect(mine.value.find((row) => row.booking_id === memberTarget))
      .toMatchObject({ status: 'cancelled', cancelled_by: owner.id })
    const { data: events, error: eventError } = await admin.client.rpc('get_admin_booking_history',
      { p_from: null, p_to: null })
    expect(eventError).toBeNull()
    const ownEvents = events?.filter((event) => fixtureIds.includes(event.booking_id))
    expect(ownEvents).toHaveLength(4)
    expect(ownEvents).toEqual(expect.arrayContaining([
      expect.objectContaining({ booking_id: adminTarget, action: 'cancelled', actor_name: 'Vikram Narayanan' }),
      expect.objectContaining({ booking_id: memberTarget, action: 'cancelled', actor_name: 'Arjun Raman' }),
    ]))
  }, 60_000)
})
