import { istTime, type Room, type VisibleBooking } from './model'

// Return only non-sensitive occupancy data for the room-door surface.
export function tabletStatus(room: Room, bookings: VisibleBooking[], now: Date) {
  const current = bookings.filter((item) => item.roomId === room.id).sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  const active = current.find((item) => new Date(item.startsAt) <= now && now < new Date(item.endsAt))
  const next = current.find((item) => new Date(item.startsAt) > now)
  const clock = istTime(now.toISOString())
  return { occupied: Boolean(active), closed: clock < room.opening_time.slice(0, 5) || clock >= room.closing_time.slice(0, 5),
    until: active ? istTime(active.endsAt) : null,
    nextAt: next ? istTime(next.startsAt) : null }
}
