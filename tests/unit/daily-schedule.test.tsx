import type { SupabaseClient } from '@supabase/supabase-js'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { BookingService, ScheduleBooking } from '../../src/booking/service'
import type { Database } from '../../src/lib/database.types'
import { DailyScheduleView } from '../../src/schedule/DailySchedulePage'
import { roomSegments, shiftDay, todayIst, visibleBookings, type Room } from '../../src/schedule/model'
import { loadDaySchedule } from '../../src/schedule/service'

const rooms: Room[] = [
  { id: 'kaveri', name: 'Kaveri', capacity: 4, opening_time: '08:00:00', closing_time: '20:00:00' },
  { id: 'narmada', name: 'Narmada', capacity: 6, opening_time: '08:00:00', closing_time: '20:00:00' },
  { id: 'godavari', name: 'Godavari', capacity: 8, opening_time: '08:00:00', closing_time: '20:00:00' },
  { id: 'yamuna', name: 'Yamuna', capacity: 10, opening_time: '08:00:00', closing_time: '20:00:00' },
  { id: 'ganga', name: 'Ganga', capacity: 12, opening_time: '08:00:00', closing_time: '20:00:00' },
]
function row(overrides: Partial<ScheduleBooking> = {}): ScheduleBooking {
  return {
    booking_id: 'booking-1', room_id: 'kaveri', room_name: 'Kaveri',
    starts_at: '2026-12-20T04:30:00.000Z', ends_at: '2026-12-20T05:00:00.000Z',
    title: 'Planning', attendee_count: 4, booked_by: 'member-1', booker_name: 'Arjun',
    company_id: 'company-1', company_name: 'Spodata Solutions', is_mine: true,
    is_private: false, can_cancel: true, ...overrides,
  }
}
const render = (state: Parameters<typeof DailyScheduleView>[0]['state']) => renderToStaticMarkup(
  <DailyScheduleView day="2026-12-20" state={state} onDayChange={() => undefined} onRefresh={() => undefined} />,
)

describe('daily schedule model and rendering', () => {
  it('uses IST today and calendar-safe previous/next dates', () => {
    expect(todayIst(new Date('2026-12-19T20:00:00.000Z'))).toBe('2026-12-20')
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDay('2027-01-01', -1)).toBe('2026-12-31')
  })

  it('sorts multiple bookings and calculates occupied and available periods', () => {
    const later = row({ booking_id: 'booking-2', starts_at: '2026-12-20T06:00:00.000Z', ends_at: '2026-12-20T06:30:00.000Z' })
    const bookings = visibleBookings([later, row()])
    expect(bookings.map((item) => item.startsAt)).toEqual([row().starts_at, later.starts_at])
    expect(roomSegments(rooms[0], bookings).map((item) => [item.kind, item.startMinute, item.endMinute]))
      .toEqual([['available', 480, 600], ['booked', 600, 630], ['available', 630, 690],
        ['booked', 690, 720], ['available', 720, 1200]])
  })

  it('never displays private titles, people, booker or company, while showing permitted details', () => {
    const privateRow = row({ is_private: true, title: 'Secret strategy', attendee_count: 7,
      booker_name: 'Hidden Person', company_name: 'Hidden Company', is_mine: false })
    const privateView = visibleBookings([privateRow])
    expect(privateView[0]).toMatchObject({ title: 'Booked', attendeeCount: null, bookerName: null, companyName: null })
    const html = render({ status: 'ready', view: { rooms, bookings: privateView } })
    for (const secret of ['Secret strategy', 'Hidden Person', 'Hidden Company', '7 people']) expect(html).not.toContain(secret)
    expect(html).toContain('Booked')
    const sameCompany = visibleBookings([row({ is_mine: false, booker_name: 'Priya' })])
    expect(render({ status: 'ready', view: { rooms, bookings: sameCompany } })).toContain('Priya')
    const admin = visibleBookings([row({ is_mine: false, company_name: 'GoFloaters' })])
    expect(render({ status: 'ready', view: { rooms, bookings: admin } })).toContain('GoFloaters')
  })

  it('offers explicit cancellation only for an admin-visible cancellable booking', () => {
    const view = { rooms, bookings: visibleBookings([row({ is_mine: false })]) }
    const base = { day: '2026-12-20', state: { status: 'ready' as const, view },
      onDayChange: () => undefined, onRefresh: () => undefined }
    expect(renderToStaticMarkup(<DailyScheduleView {...base} />)).not.toContain('Cancel booking')
    const admin = renderToStaticMarkup(<DailyScheduleView {...base} canManage />)
    expect(admin).toContain('Cancel booking')
    expect(admin).not.toContain('Yes, cancel booking')
    const confirmation = renderToStaticMarkup(<DailyScheduleView {...base} canManage selectedId="booking-1" />)
    expect(confirmation).toContain('Cancel this booking?')
    expect(confirmation).toContain('Keep booking')
    expect(confirmation).toContain('Yes, cancel booking')
    const denied = { rooms, bookings: visibleBookings([row({ is_mine: false, can_cancel: false })]) }
    expect(renderToStaticMarkup(<DailyScheduleView {...base} state={{ status: 'ready', view: denied }} canManage />))
      .not.toContain('Cancel booking')
    const privateRow = visibleBookings([row({ is_private: true, title: 'Secret', can_cancel: true })])
    expect(privateRow[0]).toMatchObject({ bookingId: null, canCancel: false })
    expect(renderToStaticMarkup(<DailyScheduleView {...base} state={{ status: 'ready', view: { rooms, bookings: privateRow } }} canManage />))
      .not.toContain('Cancel booking')
  })

  it('shows five active rooms, empty, loading and failure states', () => {
    const empty = render({ status: 'ready', view: { rooms, bookings: [] } })
    for (const room of rooms) expect(empty).toContain(room.name)
    expect(empty).toContain('No meetings are booked')
    expect(empty).toContain('Available all day')
    expect(render({ status: 'loading' })).toContain('Loading the room schedule')
    expect(render({ status: 'error', message: 'Service unavailable' })).toContain('Service unavailable')
  })

  it('loads only active rooms and authorized schedule RPC rows', async () => {
    const eq = vi.fn().mockResolvedValue({ data: [...rooms].reverse(), error: null })
    const select = vi.fn().mockReturnValue({ eq })
    const from = vi.fn().mockReturnValue({ select })
    const daySchedule = vi.fn().mockResolvedValue({ ok: true, value: [row()] })
    const result = await loadDaySchedule({ from } as unknown as SupabaseClient<Database>,
      { daySchedule } as unknown as BookingService, '2026-12-20')
    expect(from).toHaveBeenCalledWith('rooms')
    expect(eq).toHaveBeenCalledWith('is_active', true)
    expect(daySchedule).toHaveBeenCalledWith('2026-12-20')
    expect(result.ok && result.value.rooms.map((room) => room.name)).toEqual(rooms.map((room) => room.name))
  })
})
