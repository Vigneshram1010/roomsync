import type { SupabaseClient } from '@supabase/supabase-js'
import { BookingService, type BookingResult } from '../booking/service'
import type { Database } from '../lib/database.types'
import { type Room, type VisibleBooking, visibleBookings } from './model'

export type DayView = { rooms: Room[]; bookings: VisibleBooking[] }

export async function loadDaySchedule(
  client: SupabaseClient<Database>, bookings: BookingService, day: string,
): Promise<BookingResult<DayView>> {
  try {
    const [roomResult, scheduleResult] = await Promise.all([
      client.from('rooms').select('id,name,capacity,opening_time,closing_time').eq('is_active', true),
      bookings.daySchedule(day),
    ])
    if (roomResult.error || !roomResult.data) {
      return { ok: false, code: 'server', message: 'Could not load the active rooms. Try refreshing.' }
    }
    if (!scheduleResult.ok) return scheduleResult
    const rooms = [...roomResult.data].sort((a, b) => a.capacity - b.capacity || a.name.localeCompare(b.name))
    return { ok: true, value: { rooms, bookings: visibleBookings(scheduleResult.value) } }
  } catch {
    return { ok: false, code: 'network', message: 'Could not reach the room schedule. Try refreshing.' }
  }
}
