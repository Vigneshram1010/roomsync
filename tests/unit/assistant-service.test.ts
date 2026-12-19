import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { BookingService } from '../../src/booking/service'
import type { Database } from '../../src/lib/database.types'
import { emptyIntent, type BookingIntent, validateDetails } from '../../src/assistant/intent'
import { AssistantService } from '../../src/assistant/service'

const now = new Date('2026-12-19T12:00:00.000Z')
const ready: BookingIntent = {
  status: 'ready', title: null, attendee_count: 6, date: '2026-12-20',
  start_time: '15:00', duration_minutes: 60, preferred_room_name: null,
  missing_fields: [], clarification_message: null,
}
const rooms = [
  { id: 'kaveri', name: 'Kaveri', capacity: 4, opening_time: '08:00:00', closing_time: '20:00:00' },
  { id: 'narmada', name: 'Narmada', capacity: 6, opening_time: '08:00:00', closing_time: '20:00:00' },
  { id: 'godavari', name: 'Godavari', capacity: 8, opening_time: '08:00:00', closing_time: '20:00:00' },
]
function setup(intent: BookingIntent = ready) {
  const invoke = vi.fn().mockResolvedValue({ data: { intent }, error: null })
  const eq = vi.fn().mockResolvedValue({ data: rooms, error: null })
  const select = vi.fn().mockReturnValue({ eq })
  const from = vi.fn().mockReturnValue({ select })
  const availableRooms = vi.fn().mockResolvedValue({ ok: true, value: [
    { room_id: 'godavari', room_name: 'Godavari', capacity: 8 },
    { room_id: 'narmada', room_name: 'Narmada', capacity: 6 },
  ] })
  const create = vi.fn()
  const cancel = vi.fn()
  const client = { functions: { invoke }, from } as unknown as SupabaseClient<Database>
  const booking = { availableRooms, create, cancel } as unknown as BookingService
  return { assistant: new AssistantService(client, booking), invoke, from, availableRooms, create, cancel }
}

describe('deterministic proposal preparation', () => {
  it('converts IST, supplies a neutral title and picks the smallest available room', async () => {
    const f = setup()
    const result = await f.assistant.analyze('Room for 6 tomorrow at 3 PM for an hour', now)
    expect(result.kind).toBe('proposal')
    if (result.kind === 'proposal') {
      expect(result.proposal).toMatchObject({
        title: 'Meeting', roomId: 'narmada', attendeeCount: 6,
        startsAt: '2026-12-20T09:30:00.000Z', endsAt: '2026-12-20T10:30:00.000Z',
      })
    }
    expect(f.create).not.toHaveBeenCalled()
    expect(f.cancel).not.toHaveBeenCalled()
  })

  it('preserves partial details and supports manual revalidation without AI', async () => {
    const f = setup({ ...ready, status: 'needs_clarification', date: null,
      missing_fields: ['date'], clarification_message: 'Which day?' })
    const partial = await f.assistant.analyze('Room for six at 3 PM', now)
    expect(partial).toMatchObject({ kind: 'needs_clarification', intent: { attendee_count: 6 } })
    const edited = await f.assistant.revalidate({ ...ready, preferred_room_name: ' nArMaDa ' }, now)
    expect(edited).toMatchObject({ kind: 'proposal', proposal: { roomId: 'narmada' } })
    expect(f.invoke).toHaveBeenCalledOnce()
    expect(f.create).not.toHaveBeenCalled()
  })

  it('rejects unknown and unavailable preferred rooms without substitution', async () => {
    const f = setup()
    expect(await f.assistant.revalidate({ ...ready, preferred_room_name: 'Invented Room' }, now))
      .toMatchObject({ kind: 'invalid_details' })
    expect(f.availableRooms).not.toHaveBeenCalled()
    f.availableRooms.mockResolvedValue({ ok: true, value: [] })
    expect(await f.assistant.revalidate({ ...ready, preferred_room_name: 'Kaveri' }, now))
      .toMatchObject({ kind: 'no_room' })
  })

  it('keeps the editable intent when the availability service cannot be reached', async () => {
    const f = setup()
    f.availableRooms.mockRejectedValueOnce(new Error('internal detail'))
    expect(await f.assistant.revalidate(ready, now)).toMatchObject({
      kind: 'availability_failure', intent: ready,
      message: 'Could not reach the availability service.',
    })
  })

  it('rejects invalid dates, midnight crossings, headcount, duration and alignment', () => {
    const cases: BookingIntent[] = [
      { ...ready, date: '2026-02-30' },
      { ...ready, start_time: '23:45', duration_minutes: 30 },
      { ...ready, attendee_count: 0 },
      { ...ready, duration_minutes: 10 },
      { ...ready, start_time: '15:05' },
      { ...ready, start_time: '07:00' },
      { ...ready, date: '2026-12-18' },
      { ...ready, start_time: '3 PM' },
    ]
    for (const candidate of cases) expect(validateDetails(candidate, now).ok).toBe(false)
    expect(validateDetails(emptyIntent(), now)).toMatchObject({ kind: 'needs_clarification' })
  })

  it('returns an unsupported response and safe provider errors', async () => {
    const f = setup({ ...ready, status: 'unsupported', clarification_message: 'Recurring bookings are unsupported.' })
    expect(await f.assistant.analyze('Book every Monday', now)).toMatchObject({ kind: 'unsupported' })
    f.invoke.mockResolvedValueOnce({ data: null, error: { context: { status: 429 } } })
    expect(await f.assistant.analyze('Book tomorrow', now)).toMatchObject({ kind: 'ai_failure', code: 'quota' })
    f.invoke.mockResolvedValueOnce({ data: { intent: { ...ready, attendee_count: 'six' } }, error: null })
    expect(await f.assistant.analyze('Book tomorrow', now)).toMatchObject({ kind: 'ai_failure', code: 'invalid_response' })
  })
})
