import { describe, expect, it } from 'vitest'
import { mapBookingError } from '../../src/booking/service'

describe('booking error boundary', () => {
  it('maps a concurrent exclusion conflict without disclosing another booking', () => {
    expect(mapBookingError({ code: 'P1007' })).toEqual({
      ok: false, code: 'conflict', message: 'This room was booked for the requested time. Choose another slot.',
    })
    expect(mapBookingError({ code: 'P1008' }).message).not.toContain('owner')
  })

  it('maps timestamp parsing failures to actionable input errors', () => {
    for (const code of ['22007', '22008', '22009', '22P02']) {
      expect(mapBookingError({ code }).code).toBe('invalid_input')
    }
  })
})
