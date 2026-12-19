import type { BookingResult, BookingService, CancellationConfirmation, PersonalBooking } from './service'

export function isUpcoming(booking: PersonalBooking, now = new Date()): boolean {
  return booking.status === 'confirmed' && new Date(booking.ends_at).getTime() > now.getTime()
}

export function splitPersonalBookings(rows: PersonalBooking[], now = new Date()) {
  const upcoming: PersonalBooking[] = []
  const pastAndCancelled: PersonalBooking[] = []
  for (const row of rows) (isUpcoming(row, now) ? upcoming : pastAndCancelled).push(row)
  upcoming.sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.booking_id.localeCompare(b.booking_id))
  pastAndCancelled.sort((a, b) => b.starts_at.localeCompare(a.starts_at) || b.booking_id.localeCompare(a.booking_id))
  return { upcoming, pastAndCancelled }
}

export async function cancelPersonalBooking(
  service: Pick<BookingService, 'cancel'>, bookingId: string, pending: Set<string>,
): Promise<BookingResult<CancellationConfirmation> | { ok: false; code: 'busy'; message: string }> {
  if (pending.has(bookingId)) return { ok: false, code: 'busy', message: 'Cancellation is already in progress.' }
  pending.add(bookingId)
  try {
    return await service.cancel(bookingId)
  } catch {
    return { ok: false, code: 'network', message: 'Could not reach the booking service.' }
  } finally {
    pending.delete(bookingId)
  }
}
