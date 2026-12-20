import type { SupabaseClient } from '@supabase/supabase-js'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { findAlternatives } from '../../src/assistant/alternatives'
import { editIntent } from '../../src/assistant/flow'
import { AssistantService } from '../../src/assistant/service'
import type { BookingIntent } from '../../src/assistant/intent'
import type { BookingService, AvailableRoom } from '../../src/booking/service'
import type { Database } from '../../src/lib/database.types'
import { TabletDisplay } from '../../src/schedule/TabletDisplay'
import { tabletStatus } from '../../src/schedule/tablet'
import type { Room, VisibleBooking } from '../../src/schedule/model'
import { AdminHistoryPage, AdminHistoryView } from '../../src/admin/AdminHistoryPage'

const intent: BookingIntent = { status: 'ready', title: 'Test', attendee_count: 3,
  date: '2035-02-06', start_time: '10:00', duration_minutes: 60,
  preferred_room_name: 'Kaveri', missing_fields: [], clarification_message: null }
const room = (id: string, name: string, capacity: number): AvailableRoom =>
  ({ room_id: id, room_name: name, capacity, opening_time: '08:00', closing_time: '20:00' })
const client = { from: () => ({ select: () => ({ eq: async () => ({ data: [
  { id: 'k', name: 'Kaveri', capacity: 4 }, { id: 'g', name: 'Ganga', capacity: 8 },
], error: null }) }) }) } as unknown as SupabaseClient<Database>
const now = new Date('2026-12-20T00:00:00Z')

describe('Phase 009 alternatives', () => {
  it('suggests another suitable room at the original time and requires revalidation after selection', async () => {
    const availableRooms = vi.fn().mockResolvedValue({ ok: true, value: [room('g', 'Ganga', 8)] })
    const booking = { availableRooms } as unknown as BookingService
    const options = await findAlternatives(client, booking, intent, now)
    expect(options[0]).toMatchObject({ roomName: 'Ganga', startTime: '10:00', kind: 'room' })
    const selected = editIntent(intent, 'preferred_room_name', options[0].roomName)
    const assistant = new AssistantService(client, booking)
    expect((await assistant.revalidate(selected, now)).kind).toBe('proposal')
    expect(availableRooms).toHaveBeenCalled()
  })

  it('finds the closest aligned available time and rejects undersized rooms', async () => {
    const availableRooms = vi.fn().mockImplementation(async (start: string) => ({ ok: true,
      value: start.includes('04:45:00') ? [room('g', 'Ganga', 8)] : [] }))
    const options = await findAlternatives(client, { availableRooms } as unknown as BookingService, intent, now)
    expect(options[0]).toMatchObject({ kind: 'time', startTime: '10:15', capacity: 8 })
    expect(options.every((option) => option.capacity >= intent.attendee_count!)).toBe(true)
  })
})

describe('Phase 009 protected views', () => {
  it('derives tablet status without rendering private booking fields', () => {
    const selectedRoom: Room = { id: 'k', name: 'Kaveri', capacity: 4,
      opening_time: '08:00', closing_time: '20:00' }
    const booking: VisibleBooking = { bookingId: 'booking-1', canCancel: true,
      roomId: 'k', startsAt: '2035-02-06T04:30:00Z',
      endsAt: '2035-02-06T05:30:00Z', title: 'SECRET TITLE', attendeeCount: 3,
      bookerName: 'SECRET PERSON', companyName: 'SECRET COMPANY', isMine: true, isPrivate: false }
    expect(tabletStatus(selectedRoom, [booking], new Date('2035-02-06T05:00:00Z')))
      .toEqual({ occupied: true, closed: false, until: '11:00', nextAt: null })
    expect(tabletStatus(selectedRoom, [booking], new Date('2035-02-05T22:00:00Z')).closed).toBe(true)
    const html = renderToStaticMarkup(<TabletDisplay client={{} as SupabaseClient<Database>}
      booking={{} as BookingService} refreshVersion={0} onExit={() => undefined} />)
    expect(html).not.toContain('SECRET')
    expect(html).toContain('Exit display')
  })

  it('loads admin history only through the gated RPC', () => {
    const rpc = vi.fn().mockResolvedValue({ data: [], error: null })
    const html = renderToStaticMarkup(<AdminHistoryPage client={{ rpc } as unknown as SupabaseClient<Database>} />)
    expect(html).toContain('Booking and cancellation history')
    expect(html).toContain('Loading history')
    expect(rpc).not.toHaveBeenCalled() // SSR does not run effects
    const entries = renderToStaticMarkup(<AdminHistoryView loading={false} error="" rows={[
      { event_id: '1', booking_id: 'b', action: 'created', occurred_at: '2026-12-20T04:30:00Z',
        title: 'Planning', room_name: 'Kaveri', actor_name: 'Arjun Raman' },
      { event_id: '2', booking_id: 'b', action: 'cancelled', occurred_at: '2026-12-20T05:30:00Z',
        title: 'Planning', room_name: 'Kaveri', actor_name: 'Arjun Raman' },
    ]} />)
    expect(entries).toContain('Booking created')
    expect(entries).toContain('Booking cancelled')
    expect(entries).toContain('Arjun Raman')
  })
})
