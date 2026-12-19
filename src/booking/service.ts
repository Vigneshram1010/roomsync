import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../lib/database.types'

type Functions = Database['public']['Functions']
type CreatedRow = Functions['create_booking']['Returns'][number]
type CancelledRow = Functions['cancel_booking']['Returns'][number]
type ScheduleRow = Functions['get_day_schedule']['Returns'][number]
type MineRow = Functions['get_my_bookings']['Returns'][number]
type RoomRow = Functions['find_available_rooms']['Returns'][number]

export type BookingErrorCode =
  | 'authentication' | 'missing_profile' | 'invalid_input' | 'capacity'
  | 'opening_hours' | 'past_time' | 'conflict' | 'unavailable'
  | 'already_cancelled' | 'completed' | 'server' | 'network'

export type BookingResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: BookingErrorCode; message: string }

const errors: Record<BookingErrorCode, string> = {
  authentication: 'Sign in to continue.',
  missing_profile: 'Your application profile is unavailable.',
  invalid_input: 'Check the booking details and 15-minute time boundaries.',
  capacity: 'Choose a room with enough seats.',
  opening_hours: 'Choose a time within the room opening hours and one centre day.',
  past_time: 'Choose a future start time.',
  conflict: 'This room was booked for the requested time. Choose another slot.',
  unavailable: 'The room or booking is unavailable.',
  already_cancelled: 'This booking has already been cancelled.',
  completed: 'A completed meeting cannot be cancelled.',
  server: 'The booking service could not complete the request.',
  network: 'Could not reach the booking service.',
}

export function mapBookingError(error: Pick<PostgrestError, 'code'>): Extract<BookingResult<never>, { ok: false }> {
  const code: BookingErrorCode = ({
    '28000': 'authentication',
    '42501': 'authentication',
    '22007': 'invalid_input',
    '22008': 'invalid_input',
    '22009': 'invalid_input',
    '22P02': 'invalid_input',
    P0002: 'missing_profile',
    P1003: 'invalid_input',
    P1004: 'capacity',
    P1005: 'opening_hours',
    P1006: 'past_time',
    P1007: 'conflict',
    P1008: 'unavailable',
    P1009: 'already_cancelled',
    P1010: 'completed',
  } as Record<string, BookingErrorCode>)[error.code] ?? 'server'
  return { ok: false, code, message: errors[code] }
}

const networkError: Extract<BookingResult<never>, { ok: false }> =
  { ok: false, code: 'network', message: errors.network }
const emptyError: Extract<BookingResult<never>, { ok: false }> =
  { ok: false, code: 'server', message: errors.server }

export type CreateBookingInput = {
  roomId: string
  title: string
  attendeeCount: number
  startsAt: string
  endsAt: string
}

export type BookingConfirmation = CreatedRow
export type CancellationConfirmation = CancelledRow
export type PersonalBooking = MineRow
export type AvailableRoom = RoomRow
export type ScheduleBooking = Omit<ScheduleRow,
  'booking_id' | 'booked_by' | 'booker_name' | 'company_id' | 'company_name' | 'attendee_count'> & {
  booking_id: string | null
  booked_by: string | null
  booker_name: string | null
  company_id: string | null
  company_name: string | null
  attendee_count: number | null
}

export class BookingService {
  private readonly client: SupabaseClient<Database>

  constructor(client: SupabaseClient<Database>) {
    this.client = client
  }

  async create(input: CreateBookingInput): Promise<BookingResult<BookingConfirmation>> {
    try {
      const { data, error } = await this.client.rpc('create_booking', {
        p_room_id: input.roomId,
        p_title: input.title,
        p_attendee_count: input.attendeeCount,
        p_starts_at: input.startsAt,
        p_ends_at: input.endsAt,
      })
      if (error) return mapBookingError(error)
      return data?.[0] ? { ok: true, value: data[0] } : emptyError
    } catch {
      return networkError
    }
  }

  async cancel(bookingId: string): Promise<BookingResult<CancellationConfirmation>> {
    try {
      const { data, error } = await this.client.rpc('cancel_booking', { p_booking_id: bookingId })
      if (error) return mapBookingError(error)
      return data?.[0] ? { ok: true, value: data[0] } : emptyError
    } catch {
      return networkError
    }
  }

  async daySchedule(day: string): Promise<BookingResult<ScheduleBooking[]>> {
    try {
      const { data, error } = await this.client.rpc('get_day_schedule', { p_day: day })
      if (error) return mapBookingError(error)
      return { ok: true, value: (data ?? []) as ScheduleBooking[] }
    } catch {
      return networkError
    }
  }

  async myBookings(): Promise<BookingResult<PersonalBooking[]>> {
    try {
      const { data, error } = await this.client.rpc('get_my_bookings')
      if (error) return mapBookingError(error)
      return { ok: true, value: data ?? [] }
    } catch {
      return networkError
    }
  }

  async availableRooms(
    startsAt: string, endsAt: string, attendeeCount: number, preferredRoomId?: string,
  ): Promise<BookingResult<AvailableRoom[]>> {
    try {
      const { data, error } = await this.client.rpc('find_available_rooms', {
        p_starts_at: startsAt,
        p_ends_at: endsAt,
        p_attendee_count: attendeeCount,
        ...(preferredRoomId ? { p_preferred_room_id: preferredRoomId } : {}),
      })
      if (error) return mapBookingError(error)
      return { ok: true, value: data ?? [] }
    } catch {
      return networkError
    }
  }
}
