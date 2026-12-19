import type { SupabaseClient } from '@supabase/supabase-js'
import { BookingService } from '../booking/service'
import type { Database } from '../lib/database.types'
import { validateDetails, type BookingIntent } from './intent'

export type Alternative = { roomId: string; roomName: string; capacity: number; startTime: string; kind: 'room' | 'time' }

// Suggestions are advisory. Selection always goes through revalidate and confirmation.
export async function findAlternatives(client: SupabaseClient<Database>, booking: BookingService,
  intent: BookingIntent, now = new Date()): Promise<Alternative[]> {
  const valid = validateDetails(intent, now)
  if (!valid.ok) return []
  const original = valid.value
  const roomsResult = await client.from('rooms').select('id,name,capacity').eq('is_active', true)
  if (roomsResult.error || !roomsResult.data) return []
  const preferred = roomsResult.data.find((room) => room.name.toLowerCase() === original.preferredRoomName?.toLowerCase())
  const originalAvailability = await booking.availableRooms(original.startsAt, original.endsAt, original.attendeeCount)
  if (!originalAvailability.ok) return []
  const suggestions: Alternative[] = originalAvailability.value
    .filter((room) => room.room_id !== preferred?.id && room.capacity >= original.attendeeCount)
    .slice(0, 3)
    .map((room) => ({ roomId: room.room_id, roomName: room.room_name, capacity: room.capacity,
      startTime: original.startTime, kind: 'room' as const }))
  const originalMinute = Number(original.startTime.slice(0, 2)) * 60 + Number(original.startTime.slice(3))
  for (let delta = 15; delta <= 180 && suggestions.length < 6; delta += 15) {
    for (const minute of [originalMinute - delta, originalMinute + delta]) {
      if (suggestions.length >= 6) break
      const startTime = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
      const candidate = validateDetails({ ...intent, start_time: startTime }, now)
      if (!candidate.ok) continue
      const result = await booking.availableRooms(candidate.value.startsAt, candidate.value.endsAt,
        candidate.value.attendeeCount, preferred?.id)
      if (!result.ok) continue
      const room = result.value.find((item) => item.capacity >= original.attendeeCount)
      if (room) suggestions.push({ roomId: room.room_id, roomName: room.room_name,
        capacity: room.capacity, startTime, kind: 'time' })
    }
  }
  return suggestions
}
