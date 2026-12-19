import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../lib/database.types'

export type ScheduleConnection = 'connecting' | 'connected' | 'disconnected'

let nextChannelId = 0

export function subscribeScheduleRevision(
  client: SupabaseClient<Database>, onRefresh: () => void,
  onConnection: (state: ScheduleConnection) => void,
): () => void {
  let active = true
  let lastRevision = -1
  let catchupTimer: ReturnType<typeof setTimeout> | null = null
  onConnection('connecting')
  let channel: ReturnType<typeof client.channel> | null = null
  try {
    channel = client.channel(`roomsync-schedule-revision-${++nextChannelId}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'schedule_updates', filter: 'id=eq.1',
      }, (payload) => {
        if (!active) return
        const row = payload.new as { id?: unknown; revision?: unknown }
        if (row.id !== 1 || typeof row.revision !== 'number' ||
          !Number.isSafeInteger(row.revision) || row.revision <= lastRevision) return
        lastRevision = row.revision
        onRefresh()
      })
    channel.subscribe((status) => {
      if (!active) return
      if (status === 'SUBSCRIBED') {
        onConnection('connected')
        onRefresh() // Catch changes missed before subscription or during reconnection.
        if (catchupTimer) clearTimeout(catchupTimer)
        catchupTimer = setTimeout(() => {
          catchupTimer = null
          if (active) onRefresh() // Catch a mutation committed just after the join acknowledgement.
        }, 2_000)
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        if (catchupTimer) clearTimeout(catchupTimer)
        catchupTimer = null
        onConnection('disconnected')
      }
    })
  } catch {
    active = false
    if (catchupTimer) clearTimeout(catchupTimer)
    if (channel) void client.removeChannel(channel)
    onConnection('disconnected')
    return () => undefined
  }
  return () => {
    active = false
    if (catchupTimer) clearTimeout(catchupTimer)
    void client.removeChannel(channel)
  }
}
