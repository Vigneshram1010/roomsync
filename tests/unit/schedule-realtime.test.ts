import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { Database } from '../../src/lib/database.types'
import { subscribeScheduleRevision } from '../../src/schedule/realtime'

describe('schedule revision subscription', () => {
  it('subscribes only to the revision row, refreshes on changes and reconnects', () => {
    let change!: (payload: { new: unknown }) => void
    let status!: (value: string) => void
    const channel = {
      on: vi.fn((_type, _filter, callback) => { change = callback; return channel }),
      subscribe: vi.fn((callback) => { status = callback; return channel }),
    }
    const client = { channel: vi.fn().mockReturnValue(channel), removeChannel: vi.fn().mockResolvedValue('ok') }
    const refresh = vi.fn()
    const connection = vi.fn()
    const cleanup = subscribeScheduleRevision(client as unknown as SupabaseClient<Database>, refresh, connection)
    expect(channel.on).toHaveBeenCalledWith('postgres_changes', {
      event: 'UPDATE', schema: 'public', table: 'schedule_updates', filter: 'id=eq.1',
    }, expect.any(Function))
    expect(connection).toHaveBeenLastCalledWith('connecting')
    status('SUBSCRIBED')
    expect(refresh).toHaveBeenCalledTimes(1)
    change({ new: { id: 1, revision: 17 } })
    expect(refresh).toHaveBeenCalledTimes(2)
    change({ new: { id: 1, revision: 17, title: 'ignore untrusted payload' } })
    change({ new: { id: 2, revision: 18 } })
    expect(refresh).toHaveBeenCalledTimes(2)
    status('TIMED_OUT')
    expect(connection).toHaveBeenLastCalledWith('disconnected')
    status('SUBSCRIBED')
    expect(connection).toHaveBeenLastCalledWith('connected')
    expect(refresh).toHaveBeenCalledTimes(3)
    cleanup()
    expect(client.removeChannel).toHaveBeenCalledWith(channel)
    change({ new: { id: 1, revision: 18 } })
    status('CHANNEL_ERROR')
    expect(refresh).toHaveBeenCalledTimes(3)
    expect(connection).toHaveBeenLastCalledWith('connected')
  })

  it('rechecks shortly after joining if a create event is missed, and clears the timer on sign-out', () => {
    vi.useFakeTimers()
    try {
      let status!: (value: string) => void
      const channel = {
        on: vi.fn().mockReturnThis(),
        subscribe: vi.fn((callback) => { status = callback; return channel }),
      }
      const client = { channel: vi.fn().mockReturnValue(channel), removeChannel: vi.fn().mockResolvedValue('ok') }
      const refresh = vi.fn()
      const cleanup = subscribeScheduleRevision(client as unknown as SupabaseClient<Database>, refresh, vi.fn())
      status('SUBSCRIBED')
      expect(refresh).toHaveBeenCalledTimes(1)
      // The simulated booking commits after the first read; its change event is not delivered.
      vi.advanceTimersByTime(1_999)
      expect(refresh).toHaveBeenCalledTimes(1)
      vi.advanceTimersByTime(1)
      expect(refresh).toHaveBeenCalledTimes(2)
      status('SUBSCRIBED') // Reconnection also schedules a catch-up read.
      expect(refresh).toHaveBeenCalledTimes(3)
      cleanup() // The protected shell unmounts on sign-out.
      vi.advanceTimersByTime(2_000)
      expect(refresh).toHaveBeenCalledTimes(3)
      expect(client.removeChannel).toHaveBeenCalledWith(channel)
    } finally {
      vi.useRealTimers()
    }
  })
})
