import type { SupabaseClient } from '@supabase/supabase-js'
import { BookingService } from '../booking/service'
import type { Database } from '../lib/database.types'
import { intentSchema, type BookingIntent, type ValidatedDetails, validateDetails } from './intent'

export type Proposal = ValidatedDetails & {
  roomId: string
  roomName: string
  capacity: number
}

export type AssistantOutcome =
  | { kind: 'proposal'; intent: BookingIntent; proposal: Proposal }
  | { kind: 'needs_clarification' | 'invalid_details' | 'unsupported' | 'no_room' | 'availability_failure';
      intent: BookingIntent; message: string }
  | { kind: 'ai_failure'; code: string; message: string }

const failureMessages: Record<string, string> = {
  authentication: 'Sign in to use the booking assistant.',
  missing_profile: 'Your application profile is unavailable.',
  quota: 'The assistant is temporarily at its usage limit. Enter the details manually.',
  timeout: 'The assistant timed out. Enter the details manually or try again later.',
  safety_block: 'The assistant could not interpret that request. Enter the details manually.',
  invalid_response: 'The assistant returned invalid details. Enter them manually.',
  provider_failure: 'The assistant is unavailable. Enter the details manually.',
  network: 'The assistant could not be reached. Enter the details manually.',
}

function errorOutcome(code: string): AssistantOutcome {
  return { kind: 'ai_failure', code, message: failureMessages[code] ?? failureMessages.provider_failure }
}

export class AssistantService {
  private readonly client: SupabaseClient<Database>
  private readonly bookings: BookingService

  constructor(client: SupabaseClient<Database>, bookings?: BookingService) {
    this.client = client
    this.bookings = bookings ?? new BookingService(client)
  }

  async interpret(text: string): Promise<{ ok: true; intent: BookingIntent } | { ok: false; outcome: AssistantOutcome }> {
    if (!text.trim() || text.trim().length > 500) {
      return { ok: false, outcome: errorOutcome('invalid_response') }
    }
    try {
      const { data, error } = await this.client.functions.invoke('parse-booking', { body: { text: text.trim() } })
      if (error) {
        const status = (error as { context?: { status?: number } }).context?.status
        const code = status === 401 ? 'authentication' : status === 403 ? 'missing_profile' :
          status === 429 ? 'quota' : status === 504 ? 'timeout' : 'provider_failure'
        return { ok: false, outcome: errorOutcome(code) }
      }
      const parsed = intentSchema.safeParse((data as { intent?: unknown } | null)?.intent)
      return parsed.success
        ? { ok: true, intent: parsed.data }
        : { ok: false, outcome: errorOutcome('invalid_response') }
    } catch {
      return { ok: false, outcome: errorOutcome('network') }
    }
  }

  async analyze(text: string, now = new Date()): Promise<AssistantOutcome> {
    const interpreted = await this.interpret(text)
    return interpreted.ok ? this.revalidate(interpreted.intent, now) : interpreted.outcome
  }

  async revalidate(intent: BookingIntent, now = new Date()): Promise<AssistantOutcome> {
    if (intent.status === 'unsupported') {
      return { kind: 'unsupported', intent,
        message: intent.clarification_message ?? 'Only one meeting booking can be prepared at a time.' }
    }
    const details = validateDetails(intent, now)
    if (!details.ok) return { kind: details.kind, intent, message: details.message }

    let rooms: Array<{ id: string; name: string; capacity: number; opening_time: string; closing_time: string }> | null
    let roomError: unknown
    try {
      const result = await this.client.from('rooms')
        .select('id,name,capacity,opening_time,closing_time')
        .eq('is_active', true)
      rooms = result.data
      roomError = result.error
    } catch {
      return { kind: 'availability_failure', intent, message: 'Could not check the active rooms.' }
    }
    if (roomError || !rooms) {
      return { kind: 'availability_failure', intent, message: 'Could not check the active rooms.' }
    }
    const requested = details.value.preferredRoomName?.toLocaleLowerCase('en-IN')
    const preferred = requested
      ? rooms.find((room) => room.name.trim().toLocaleLowerCase('en-IN') === requested)
      : undefined
    if (requested && !preferred) {
      return { kind: 'invalid_details', intent,
        message: 'That room name is not in the active room catalogue.' }
    }
    let available
    try {
      available = await this.bookings.availableRooms(
        details.value.startsAt, details.value.endsAt, details.value.attendeeCount, preferred?.id,
      )
    } catch {
      return { kind: 'availability_failure', intent, message: 'Could not reach the availability service.' }
    }
    if (!available.ok) {
      return { kind: 'availability_failure', intent, message: available.message }
    }
    const suitable = available.value
      .filter((room) => rooms.some((catalogueRoom) => catalogueRoom.id === room.room_id))
      .sort((a, b) => a.capacity - b.capacity ||
        a.room_name.localeCompare(b.room_name) || a.room_id.localeCompare(b.room_id))
    const selected = suitable[0]
    if (!selected) {
      return { kind: 'no_room', intent, message: preferred
        ? 'The preferred room is unavailable or unsuitable for this time and group size.'
        : 'No suitable room is available. Try another time or group size.' }
    }
    return {
      kind: 'proposal', intent,
      proposal: { ...details.value, roomId: selected.room_id,
        roomName: selected.room_name, capacity: selected.capacity },
    }
  }
}
