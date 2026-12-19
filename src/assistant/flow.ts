import type { BookingConfirmation, BookingResult, BookingService } from '../booking/service'
import type { BookingIntent } from './intent'
import type { Proposal } from './service'

export type EditableField = 'title' | 'attendee_count' | 'date' | 'start_time' | 'duration_minutes' | 'preferred_room_name'

export function editIntent(intent: BookingIntent, field: EditableField, raw: string): BookingIntent {
  const value = raw.trim()
  const updated: BookingIntent = { ...intent, [field]: value === '' ? null :
    field === 'attendee_count' || field === 'duration_minutes' ? Number(value) : value }
  const missing = (['date', 'start_time', 'attendee_count', 'duration_minutes'] as const)
    .filter((name) => updated[name] === null)
  return { ...updated, status: missing.length ? 'needs_clarification' : 'ready',
    missing_fields: missing, clarification_message: null }
}

export async function confirmProposal(
  booking: Pick<BookingService, 'create'>, proposal: Proposal, gate: { current: boolean },
): Promise<BookingResult<BookingConfirmation> | { ok: false; code: 'busy'; message: string }> {
  if (gate.current) return { ok: false, code: 'busy', message: 'A booking request is already in progress.' }
  gate.current = true
  try {
    return await booking.create({ roomId: proposal.roomId, title: proposal.title,
      attendeeCount: proposal.attendeeCount, startsAt: proposal.startsAt, endsAt: proposal.endsAt })
  } catch {
    return { ok: false, code: 'network', message: 'Could not reach the booking service.' }
  } finally {
    gate.current = false
  }
}
