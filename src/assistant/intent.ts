import { z } from 'zod'

export const intentSchema = z.strictObject({
  status: z.enum(['ready', 'needs_clarification', 'unsupported']),
  title: z.string().max(120).nullable(),
  attendee_count: z.number().int().nullable(),
  date: z.string().max(10).nullable(),
  start_time: z.string().max(5).nullable(),
  duration_minutes: z.number().int().nullable(),
  preferred_room_name: z.string().max(80).nullable(),
  missing_fields: z.array(z.enum([
    'date', 'start_time', 'attendee_count', 'duration_minutes', 'preferred_room_name',
  ])).max(5),
  clarification_message: z.string().max(240).nullable(),
})

export type BookingIntent = z.infer<typeof intentSchema>

export function emptyIntent(): BookingIntent {
  return {
    status: 'needs_clarification', title: null, attendee_count: null,
    date: null, start_time: null, duration_minutes: null,
    preferred_room_name: null,
    missing_fields: ['date', 'start_time', 'attendee_count', 'duration_minutes'],
    clarification_message: 'Enter a date, time, attendee count and duration.',
  }
}

export type ValidatedDetails = {
  title: string
  attendeeCount: number
  date: string
  startTime: string
  durationMinutes: number
  startsAt: string
  endsAt: string
  preferredRoomName: string | null
}

export type DetailsResult =
  | { ok: true; value: ValidatedDetails }
  | { ok: false; kind: 'needs_clarification' | 'invalid_details'; message: string; missingFields: string[] }

const centreOffsetMinutes = 330

export function validateDetails(intent: BookingIntent, now = new Date()): DetailsResult {
  const missingFields = (['date', 'start_time', 'attendee_count', 'duration_minutes'] as const)
    .filter((field) => intent[field] === null)
  if (missingFields.length) {
    return { ok: false, kind: 'needs_clarification',
      message: 'Add the missing date, time, attendee count or duration.', missingFields }
  }
  if (intent.status === 'needs_clarification' && intent.missing_fields.length) {
    return { ok: false, kind: 'needs_clarification',
      message: intent.clarification_message ?? 'Clarify the ambiguous details.', missingFields: intent.missing_fields }
  }
  const title = intent.title?.trim() || 'Meeting'
  const count = intent.attendee_count!
  const duration = intent.duration_minutes!
  const date = intent.date!
  const time = intent.start_time!
  const invalid = (message: string): DetailsResult =>
    ({ ok: false, kind: 'invalid_details', message, missingFields: [] })
  if (title.length > 120 || !Number.isInteger(count) || count < 1) {
    return invalid('Enter a title of at most 120 characters and a positive attendee count.')
  }
  if (!Number.isInteger(duration) || duration < 15) return invalid('Duration must be at least 15 minutes.')
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const timeParts = /^(\d{2}):(\d{2})$/.exec(time)
  if (!dateParts || !timeParts) return invalid('Enter a valid centre-local date and time.')
  const [, yearText, monthText, dayText] = dateParts
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const hour = Number(timeParts[1])
  const minute = Number(timeParts[2])
  if (year < 2000 || year > 2100 || month < 1 || month > 12 ||
      day < 1 || day > 31 || hour > 23 || minute > 59) {
    return invalid('Enter a valid centre-local date and time.')
  }
  const calendar = new Date(Date.UTC(year, month - 1, day))
  if (calendar.getUTCFullYear() !== year || calendar.getUTCMonth() !== month - 1 ||
      calendar.getUTCDate() !== day) return invalid('Enter a valid calendar date.')
  const startMinute = hour * 60 + minute
  const endMinute = startMinute + duration
  if (minute % 15 !== 0 || endMinute % 15 !== 0) {
    return invalid('Start and end must use 15-minute boundaries; times are never rounded.')
  }
  if (endMinute >= 1440) return invalid('The meeting must remain on one centre-local date.')
  if (startMinute < 8 * 60 || endMinute > 20 * 60) {
    return invalid('Choose a time within centre hours, 08:00–20:00 IST.')
  }
  const startsAtMs = Date.UTC(year, month - 1, day, hour, minute) - centreOffsetMinutes * 60_000
  if (startsAtMs <= now.getTime()) return invalid('Choose a future start time.')
  const preferredRoomName = intent.preferred_room_name?.trim() ?? null
  if (intent.preferred_room_name !== null && !preferredRoomName) {
    return invalid('Enter a room name or clear the preference.')
  }
  return {
    ok: true,
    value: {
      title, attendeeCount: count, date, startTime: time, durationMinutes: duration,
      startsAt: new Date(startsAtMs).toISOString(),
      endsAt: new Date(startsAtMs + duration * 60_000).toISOString(),
      preferredRoomName,
    },
  }
}
