import { writeFileSync } from 'node:fs'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { BookingService, type BookingConfirmation, type BookingResult } from '../../src/booking/service'
import type { Database } from '../../src/lib/database.types'

const url = 'https://icyepztydyuoemyyivfh.supabase.co'
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
const memberPassword = process.env.ROOMSYNC_MEMBER_PASSWORD
const adminPassword = process.env.ROOMSYNC_ADMIN_PASSWORD
if (!key || !memberPassword || !adminPassword) throw new Error('Hosted booking tests need gitignored integration configuration')

const rooms = {
  kaveri: '20000000-0000-4000-8000-000000000001',
  narmada: '20000000-0000-4000-8000-000000000002',
  godavari: '20000000-0000-4000-8000-000000000003',
}
const day = '2035-02-05'
const at = (time: string) => `${day}T${time}:00+05:30`
const runId = Date.now().toString(36)
const prefix = `ROOMSYNC_PHASE004_${runId}_`
const fixtureFile = 'context/PHASE_004_FIXTURE_LEDGER.json'
const fixture = { runId, prefix, day, baselineRevision: 0, finalRevision: 0,
  bookings: [] as { id: string; title: string; actor: string; cancelled: boolean }[] }
const save = () => writeFileSync(fixtureFile, JSON.stringify(fixture, null, 2))
const client = () => createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
const clients: SupabaseClient<Database>[] = []
const services: Record<string, BookingService> = {}
let revision = 0

async function signIn(email: string, password: string) {
  const db = client()
  const result = await db.auth.signInWithPassword({ email, password })
  expect(result.error).toBeNull()
  clients.push(db)
  return { db, booking: new BookingService(db) }
}

async function readRevision(db: SupabaseClient<Database>) {
  const result = await db.from('schedule_updates').select('revision').eq('id', 1).single()
  expect(result.error).toBeNull()
  return result.data?.revision ?? -1
}

async function create(
  service: BookingService, actor: string, roomId: string, title: string,
  start: string, end: string, attendees = 2,
): Promise<BookingConfirmation> {
  const result = await service.create({ roomId, title: prefix + title, attendeeCount: attendees,
    startsAt: at(start), endsAt: at(end) })
  expect(result).toMatchObject({ ok: true })
  if (!result.ok) throw new Error(`Create failed: ${result.code}`)
  revision += 1
  expect(result.value.revision).toBe(revision)
  fixture.bookings.push({ id: result.value.booking_id, title: prefix + title, actor, cancelled: false })
  fixture.finalRevision = revision
  save()
  return result.value
}

async function cancel(service: BookingService, id: string) {
  const result = await service.cancel(id)
  expect(result).toMatchObject({ ok: true })
  if (!result.ok) throw new Error(`Cancel failed: ${result.code}`)
  revision += 1
  expect(result.value.revision).toBe(revision)
  const entry = fixture.bookings.find((booking) => booking.id === id)
  if (entry) entry.cancelled = true
  fixture.finalRevision = revision
  save()
}

function expectFailure(result: BookingResult<unknown>, code: string) {
  expect(result).toMatchObject({ ok: false, code })
}

describe('hosted booking engine with real user sessions', () => {
  beforeAll(async () => {
    save()
    const [arjun, priya, karthik, admin] = await Promise.all([
      signIn('arjun.spodata@example.com', memberPassword),
      signIn('priya.spodata@example.com', memberPassword),
      signIn('karthik.gofloaters@example.com', memberPassword),
      signIn('admin.roomsync@example.com', adminPassword),
    ])
    services.arjun = arjun.booking
    services.priya = priya.booking
    services.karthik = karthik.booking
    services.admin = admin.booking
    revision = await readRevision(arjun.db)
    fixture.baselineRevision = revision
    fixture.finalRevision = revision
    save()
  })

  afterAll(async () => {
    for (const db of clients) await db.auth.signOut()
    save()
  })

  it('rejects invalid inputs and leaves revision unchanged', async () => {
    const s = services.arjun
    const input = { roomId: rooms.kaveri, title: prefix + 'REJECTED', attendeeCount: 2,
      startsAt: at('10:00'), endsAt: at('11:00') }
    const failures = [
      [{ ...input, roomId: 'ffffffff-ffff-4fff-8fff-ffffffffffff' }, 'unavailable'],
      [{ ...input, attendeeCount: 0 }, 'invalid_input'],
      [{ ...input, attendeeCount: 5 }, 'capacity'],
      [{ ...input, startsAt: '2020-01-01T10:00:00+05:30', endsAt: '2020-01-01T11:00:00+05:30' }, 'past_time'],
      [{ ...input, endsAt: at('10:00') }, 'invalid_input'],
      [{ ...input, endsAt: at('10:10') }, 'invalid_input'],
      [{ ...input, endsAt: 'infinity' }, 'invalid_input'],
      [{ ...input, startsAt: at('10:05') }, 'invalid_input'],
      [{ ...input, startsAt: at('07:00'), endsAt: at('08:00') }, 'opening_hours'],
      [{ ...input, startsAt: at('19:45'), endsAt: '2035-02-06T08:00:00+05:30' }, 'opening_hours'],
      [{ ...input, title: '   ' }, 'invalid_input'],
      [{ ...input, title: 'x'.repeat(121) }, 'invalid_input'],
    ] as const
    for (const [candidate, code] of failures) expectFailure(await s.create(candidate), code)
    expect(await readRevision(clients[0])).toBe(revision)
    expectFailure(await new BookingService(client()).create(input), 'authentication')
    expect((await clients[0].from('bookings').select('id')).error?.code).toBe('42501')
    expect((await clients[0].from('booking_events').select('id')).error?.code).toBe('42501')
  }, 120_000)

  it('enforces privacy, cancellation permissions and cancelled-slot reuse', async () => {
    const a = await create(services.arjun, 'arjun', rooms.kaveri, 'A_BASE', '10:00', '11:00')
    const c = await create(services.karthik, 'karthik', rooms.narmada, 'C_OTHER_ROOM', '10:00', '11:00')
    const d = await create(services.admin, 'admin', rooms.godavari, 'D_NULL_COMPANY', '10:00', '11:00')
    expect(d.company_id).toBeNull()
    expectFailure(await services.arjun.create({ roomId: rooms.kaveri, title: prefix + 'OVERLAP',
      attendeeCount: 2, startsAt: at('10:30'), endsAt: at('11:30') }), 'conflict')
    const available = await services.arjun.availableRooms(at('10:00'), at('11:00'), 2)
    expect(available.ok && available.value.map((room) => room.room_id)).not.toContain(rooms.kaveri)
    expect(available.ok && available.value.map((room) => room.room_id)).not.toContain(rooms.narmada)

    const memberSchedule = await services.priya.daySchedule(day)
    expect(memberSchedule.ok).toBe(true)
    if (!memberSchedule.ok) return
    const ownCompany = memberSchedule.value.find((row) => row.title === a.title)
    expect(ownCompany).toMatchObject({ title: a.title, is_private: false, is_mine: false, can_cancel: false,
      booked_by: a.booked_by, company_id: a.company_id, attendee_count: 2, booking_id: null })
    expect(memberSchedule.value.filter((row) => row.is_private)).toHaveLength(2)
    for (const hidden of memberSchedule.value.filter((row) => row.is_private)) {
      expect(hidden).toMatchObject({ title: 'Booked', booking_id: null, booked_by: null,
        booker_name: null, company_id: null, company_name: null, attendee_count: null, can_cancel: false })
    }
    const adminSchedule = await services.admin.daySchedule(day)
    expect(adminSchedule.ok && adminSchedule.value.map((row) => row.booking_id)).toEqual(
      expect.arrayContaining([a.booking_id, c.booking_id, d.booking_id]))
    const arjunSchedule = await services.arjun.daySchedule(day)
    expect(arjunSchedule.ok && arjunSchedule.value.filter((row) => row.is_private)).toHaveLength(2)
    const personal = await services.arjun.myBookings()
    expect(personal.ok && personal.value.map((row) => row.booking_id)).toContain(a.booking_id)
    expect(personal.ok && personal.value.map((row) => row.booking_id)).not.toContain(c.booking_id)

    expectFailure(await services.priya.cancel(a.booking_id), 'unavailable')
    expectFailure(await services.karthik.cancel(a.booking_id), 'unavailable')
    expectFailure(await services.arjun.cancel('ffffffff-ffff-4fff-8fff-ffffffffffff'), 'unavailable')
    expect(await readRevision(clients[0])).toBe(revision)
    await cancel(services.arjun, a.booking_id)
    expectFailure(await services.arjun.cancel(a.booking_id), 'already_cancelled')
    const reuse = await create(services.arjun, 'arjun', rooms.kaveri, 'A_REUSE', '10:00', '11:00')
    expect(reuse.booking_id).not.toBe(a.booking_id)
    await cancel(services.admin, c.booking_id)
    const mine = await services.karthik.myBookings()
    expect(mine.ok && mine.value.find((row) => row.booking_id === c.booking_id)?.status).toBe('cancelled')
    expect(await readRevision(clients[0])).toBe(revision)
  }, 120_000)

  it('serializes simultaneous conflicts and cancellations', async () => {
    for (const [start, end] of [['14:00', '15:00'], ['15:00', '16:00']] as const) {
      const input = { roomId: rooms.kaveri, title: prefix + `RACE_${start}`,
        attendeeCount: 2, startsAt: at(start), endsAt: at(end) }
      const [a, b] = await Promise.all([services.arjun.create(input), services.priya.create(input)])
      const outcomes = [a, b]
      expect(outcomes.filter((result) => result.ok)).toHaveLength(1)
      expect(outcomes.filter((result) => !result.ok)).toHaveLength(1)
      expect(outcomes.find((result) => !result.ok)).toMatchObject({ code: 'conflict' })
      const winner = a.ok ? a : b
      if (!winner.ok) throw new Error('No successful concurrent booking')
      revision += 1
      expect(winner.value.revision).toBe(revision)
      fixture.bookings.push({ id: winner.value.booking_id, title: input.title,
        actor: a.ok ? 'arjun' : 'priya', cancelled: false })
      fixture.finalRevision = revision
      save()
      const schedule = await services.admin.daySchedule(day)
      expect(schedule.ok && schedule.value.filter((row) => row.room_id === rooms.kaveri &&
        new Date(row.starts_at).getTime() === new Date(at(start)).getTime())).toHaveLength(1)
      expect(await readRevision(clients[0])).toBe(revision)
    }
    const target = fixture.bookings.find((entry) => entry.title.endsWith('RACE_14:00'))
    if (!target) throw new Error('Concurrent fixture missing')
    const owner = target.actor === 'arjun' ? services.arjun : services.priya
    const results = await Promise.all([owner.cancel(target.id), services.admin.cancel(target.id)])
    expect(results.filter((result) => result.ok)).toHaveLength(1)
    expect(results.find((result) => !result.ok)).toMatchObject({ code: 'already_cancelled' })
    const winner = results.find((result) => result.ok)
    if (!winner?.ok) throw new Error('Concurrent cancellation had no winner')
    revision += 1
    expect(winner.value.revision).toBe(revision)
    target.cancelled = true
    fixture.finalRevision = revision
    save()
    expect(await readRevision(clients[0])).toBe(revision)
  }, 120_000)
})
