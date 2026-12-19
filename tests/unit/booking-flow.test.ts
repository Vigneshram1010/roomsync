import { describe, expect, it, vi } from 'vitest'
import { confirmProposal, editIntent } from '../../src/assistant/flow'
import { emptyIntent, validateDetails } from '../../src/assistant/intent'
import type { Proposal } from '../../src/assistant/service'
import type { BookingService } from '../../src/booking/service'

const now = new Date('2026-12-19T12:00:00.000Z')
const proposal: Proposal = {
  title: 'Planning', attendeeCount: 6, date: '2026-12-20', startTime: '15:00', durationMinutes: 60,
  startsAt: '2026-12-20T09:30:00.000Z', endsAt: '2026-12-20T10:30:00.000Z',
  preferredRoomName: 'Narmada', roomId: 'narmada', roomName: 'Narmada', capacity: 6,
}
const confirmation = {
  booking_id: 'booking-1', room_id: 'narmada', title: 'Planning', attendee_count: 6,
  starts_at: proposal.startsAt, ends_at: proposal.endsAt, booked_by: 'member-1',
  company_id: 'company-1', created_at: '2026-12-19T12:00:00.000Z', revision: 16,
}

describe('editable booking and explicit confirmation', () => {
  it('keeps partial details and validates manual corrections without creating a booking', () => {
    let intent = emptyIntent()
    for (const [field, value] of [
      ['attendee_count', '6'], ['date', '2026-12-20'], ['start_time', '15:00'],
      ['duration_minutes', '60'], ['preferred_room_name', 'Narmada'],
    ] as const) intent = editIntent(intent, field, value)
    expect(intent.status).toBe('ready')
    expect(intent.missing_fields).toEqual([])
    expect(validateDetails(intent, now)).toMatchObject({ ok: true, value: { startsAt: proposal.startsAt } })
    expect(editIntent(intent, 'start_time', '15:05')).toMatchObject({ start_time: '15:05' })
    expect(validateDetails(editIntent(intent, 'start_time', '15:05'), now).ok).toBe(false)
  })

  it('only calls create through explicit confirmation and passes the reviewed proposal', async () => {
    const create = vi.fn().mockResolvedValue({ ok: true, value: confirmation })
    const gate = { current: false }
    expect(create).not.toHaveBeenCalled()
    expect(await confirmProposal({ create } as unknown as BookingService, proposal, gate))
      .toEqual({ ok: true, value: confirmation })
    expect(create).toHaveBeenCalledOnce()
    expect(create).toHaveBeenCalledWith({ roomId: 'narmada', title: 'Planning', attendeeCount: 6,
      startsAt: proposal.startsAt, endsAt: proposal.endsAt })
    expect(gate.current).toBe(false)
  })

  it('blocks duplicate submissions while create is pending', async () => {
    let release!: (result: unknown) => void
    const create = vi.fn().mockReturnValue(new Promise((resolve) => { release = resolve }))
    const gate = { current: false }
    const first = confirmProposal({ create } as unknown as BookingService, proposal, gate)
    const second = await confirmProposal({ create } as unknown as BookingService, proposal, gate)
    expect(second).toMatchObject({ ok: false, code: 'busy' })
    expect(create).toHaveBeenCalledOnce()
    release({ ok: true, value: confirmation })
    expect(await first).toMatchObject({ ok: true })
    expect(gate.current).toBe(false)
  })

  it('returns conflict and safe network errors without a success confirmation', async () => {
    const gate = { current: false }
    const conflict = vi.fn().mockResolvedValue({ ok: false, code: 'conflict', message: 'This room was booked.' })
    expect(await confirmProposal({ create: conflict } as unknown as BookingService, proposal, gate))
      .toMatchObject({ ok: false, code: 'conflict' })
    const failing = vi.fn().mockRejectedValue(new Error('sensitive detail'))
    expect(await confirmProposal({ create: failing } as unknown as BookingService, proposal, gate))
      .toEqual({ ok: false, code: 'network', message: 'Could not reach the booking service.' })
  })
})
