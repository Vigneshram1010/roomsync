import type { ScheduleBooking } from '../booking/service'

export type Room = {
  id: string
  name: string
  capacity: number
  opening_time: string
  closing_time: string
}

export type VisibleBooking = {
  bookingId: string | null
  roomId: string
  startsAt: string
  endsAt: string
  title: string
  attendeeCount: number | null
  bookerName: string | null
  companyName: string | null
  isMine: boolean
  isPrivate: boolean
  canCancel: boolean
}

export type ScheduleSegment =
  | { kind: 'available'; startMinute: number; endMinute: number }
  | { kind: 'booked'; startMinute: number; endMinute: number; booking: VisibleBooking }

export function todayIst(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now)
  const part = (name: string) => parts.find((item) => item.type === name)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function shiftDay(day: string, offset: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!match) throw new Error('Invalid date')
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + offset))
  return date.toISOString().slice(0, 10)
}

export function istTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(iso))
}

export function clockMinute(clock: string): number {
  const match = /^(\d{2}):(\d{2})/.exec(clock)
  if (!match) throw new Error('Invalid clock time')
  return Number(match[1]) * 60 + Number(match[2])
}

export function minuteLabel(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
}

export function visibleBookings(rows: ScheduleBooking[]): VisibleBooking[] {
  return rows.map((row) => row.is_private ? {
    bookingId: null, canCancel: false,
    roomId: row.room_id, startsAt: row.starts_at, endsAt: row.ends_at,
    title: 'Booked', attendeeCount: null, bookerName: null, companyName: null,
    isMine: false, isPrivate: true,
  } : {
    bookingId: row.booking_id, canCancel: row.can_cancel,
    roomId: row.room_id, startsAt: row.starts_at, endsAt: row.ends_at,
    title: row.title || 'Booked', attendeeCount: row.attendee_count,
    bookerName: row.booker_name, companyName: row.company_name,
    isMine: row.is_mine, isPrivate: false,
  }).sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.endsAt.localeCompare(b.endsAt))
}

export function roomSegments(room: Room, bookings: VisibleBooking[]): ScheduleSegment[] {
  const opening = clockMinute(room.opening_time)
  const closing = clockMinute(room.closing_time)
  const ordered = bookings.filter((booking) => booking.roomId === room.id)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  const segments: ScheduleSegment[] = []
  let cursor = opening
  for (const booking of ordered) {
    const start = Math.max(opening, clockMinute(istTime(booking.startsAt)))
    const end = Math.min(closing, clockMinute(istTime(booking.endsAt)))
    if (end <= start) continue
    if (start > cursor) segments.push({ kind: 'available', startMinute: cursor, endMinute: start })
    segments.push({ kind: 'booked', startMinute: start, endMinute: end, booking })
    cursor = Math.max(cursor, end)
  }
  if (cursor < closing) segments.push({ kind: 'available', startMinute: cursor, endMinute: closing })
  return segments
}
