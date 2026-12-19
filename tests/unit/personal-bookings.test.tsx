import type { SupabaseClient } from '@supabase/supabase-js'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { PersonalBookingsView, type PersonalBookingsState } from '../../src/booking/PersonalBookingsPage'
import { cancelPersonalBooking, splitPersonalBookings } from '../../src/booking/personal'
import { BookingService, type PersonalBooking } from '../../src/booking/service'
import type { Database } from '../../src/lib/database.types'

const now = new Date('2026-12-20T00:00:00.000Z')
function row(overrides: Partial<PersonalBooking> = {}): PersonalBooking {
  return {
    booking_id: 'booking-1', room_id: 'kaveri', room_name: 'Kaveri', title: 'Planning',
    attendee_count: 3, starts_at: '2035-02-06T04:30:00.000Z', ends_at: '2035-02-06T05:30:00.000Z',
    status: 'confirmed', created_at: '2026-12-19T12:00:00.000Z',
    cancelled_at: '', cancelled_by: '', ...overrides,
  }
}
function render(state: PersonalBookingsState, tab: 'upcoming' | 'history' = 'upcoming', selectedId: string | null = null) {
  return renderToStaticMarkup(<PersonalBookingsView state={state} tab={tab} selectedId={selectedId}
    pendingId={null} notice="" now={now} onTabChange={() => undefined} onRefresh={() => undefined}
    onRequestCancel={() => undefined} onDismiss={() => undefined} onConfirm={() => undefined} />)
}

describe('personal bookings', () => {
  it('retrieves only the existing owner-scoped RPC, with no direct table query', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [row()], error: null })
    const from = vi.fn()
    const service = new BookingService({ rpc, from } as unknown as SupabaseClient<Database>)
    expect(await service.myBookings()).toMatchObject({ ok: true, value: [{ title: 'Planning' }] })
    expect(rpc).toHaveBeenCalledWith('get_my_bookings')
    expect(from).not.toHaveBeenCalled()
  })

  it('separates upcoming from completed and cancelled rows and renders IST details', () => {
    const past = row({ booking_id: 'booking-2', title: 'Past meeting', starts_at: '2026-12-19T04:30:00.000Z',
      ends_at: '2026-12-19T05:30:00.000Z' })
    const cancelled = row({ booking_id: 'booking-3', title: 'Cancelled meeting', status: 'cancelled' })
    const rows = [past, row(), cancelled]
    const groups = splitPersonalBookings(rows, now)
    expect(groups.upcoming.map((item) => item.booking_id)).toEqual(['booking-1'])
    expect(groups.pastAndCancelled.map((item) => item.booking_id)).toEqual(['booking-3', 'booking-2'])
    const upcomingHtml = render({ status: 'ready', rows })
    expect(upcomingHtml).toContain('Planning')
    expect(upcomingHtml).toContain('Kaveri')
    expect(upcomingHtml).toContain('6 February 2035')
    expect(upcomingHtml).toContain('10:00–11:00 IST')
    expect(upcomingHtml).toContain('3 attendees')
    expect(upcomingHtml).not.toContain('Past meeting')
    const historyHtml = render({ status: 'ready', rows }, 'history')
    expect(historyHtml).toContain('Past meeting')
    expect(historyHtml).toContain('Cancelled meeting')
    expect(historyHtml).not.toContain('Cancel booking')
  })

  it('requires an explicit confirmation before cancellation and shows loading, empty and error states', () => {
    expect(render({ status: 'ready', rows: [row()] })).toContain('Cancel booking')
    const confirmation = render({ status: 'ready', rows: [row()] }, 'upcoming', 'booking-1')
    expect(confirmation).toContain('Cancel this booking?')
    expect(confirmation).toContain('Yes, cancel booking')
    expect(confirmation).toContain('Keep booking')
    expect(render({ status: 'ready', rows: [] })).toContain('You have no upcoming bookings')
    expect(render({ status: 'loading' })).toContain('Loading your bookings')
    expect(render({ status: 'error', message: 'Service unavailable' })).toContain('Service unavailable')
  })

  it('passes a single cancellation to the authorized RPC and handles backend errors', async () => {
    const cancel = vi.fn().mockResolvedValueOnce({ ok: true, value: { booking_id: 'booking-1', revision: 17 } })
      .mockResolvedValueOnce({ ok: false, code: 'already_cancelled', message: 'This booking has already been cancelled.' })
    const pending = new Set<string>()
    expect(await cancelPersonalBooking({ cancel } as unknown as BookingService, 'booking-1', pending))
      .toMatchObject({ ok: true, value: { revision: 17 } })
    expect(cancel).toHaveBeenCalledWith('booking-1')
    expect(await cancelPersonalBooking({ cancel } as unknown as BookingService, 'booking-1', pending))
      .toMatchObject({ ok: false, code: 'already_cancelled' })
    cancel.mockRejectedValueOnce(new Error('private detail'))
    expect(await cancelPersonalBooking({ cancel } as unknown as BookingService, 'booking-1', pending))
      .toEqual({ ok: false, code: 'network', message: 'Could not reach the booking service.' })
  })

  it('prevents duplicate cancellation while a request is pending', async () => {
    let release!: (result: unknown) => void
    const cancel = vi.fn().mockReturnValue(new Promise((resolve) => { release = resolve }))
    const pending = new Set<string>()
    const first = cancelPersonalBooking({ cancel } as unknown as BookingService, 'booking-1', pending)
    expect(await cancelPersonalBooking({ cancel } as unknown as BookingService, 'booking-1', pending))
      .toMatchObject({ ok: false, code: 'busy' })
    expect(cancel).toHaveBeenCalledOnce()
    release({ ok: true, value: { booking_id: 'booking-1', revision: 17 } })
    expect(await first).toMatchObject({ ok: true })
    expect(pending.size).toBe(0)
  })
})
