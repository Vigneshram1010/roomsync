import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../lib/database.types'

type HistoryRow = Database['public']['Functions']['get_admin_booking_history']['Returns'][number]

export function AdminHistoryView({ rows, loading, error }: { rows: HistoryRow[]; loading: boolean; error: string }) {
  return <>
    {loading && <p role="status" className="mt-6">Loading history…</p>}
    {error && !loading && <p role="alert" className="mt-6">{error}</p>}
    {!loading && !error && rows.length === 0 && <p className="mt-6">No booking or cancellation events in this period.</p>}
    {!loading && !error && rows.length > 0 && <ol className="mt-6 space-y-3">{rows.map((row) =>
      <li key={row.event_id} className="rs-card p-4">
        <p className="font-semibold">{row.action === 'created' ? 'Booking created' : 'Booking cancelled'} · {row.title}</p>
        <p className="mt-1 text-sm text-slate-600">{row.room_name} · {new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(row.occurred_at))} IST · By {row.actor_name}</p>
      </li>)}</ol>}
  </>
}

export function AdminHistoryPage({ client }: { client: SupabaseClient<Database> }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [rows, setRows] = useState<HistoryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let active = true
    client.rpc('get_admin_booking_history', { p_from: from || null, p_to: to || null })
      .then(({ data, error: rpcError }) => {
        if (!active) return
        setLoading(false)
        setError(rpcError ? 'Could not load admin history. Check your access or retry.' : '')
        if (!rpcError) setRows(data ?? [])
      }, () => { if (active) { setLoading(false); setError('Could not reach admin history. Retry.')}})
    return () => { active = false }
  }, [client, from, to, refresh])
  return <section className="mx-auto max-w-5xl">
    <h1 className="text-3xl font-semibold">Booking and cancellation history</h1>
    <p className="mt-2 text-sm text-slate-600">Centre Admin audit events, in chronological order (IST). Latest 200 entries.</p>
    <div className="mt-6 flex flex-wrap items-end gap-3">
      <label className="text-sm">From date <input type="date" value={from} onChange={(event) => { setLoading(true); setFrom(event.target.value) }} className="rs-input mt-1" /></label>
      <label className="text-sm">To date <input type="date" value={to} onChange={(event) => { setLoading(true); setTo(event.target.value) }} className="rs-input mt-1" /></label>
      <button type="button" className="rs-button-secondary" onClick={() => { setLoading(true); setRefresh((value) => value + 1) }}>Refresh</button>
    </div>
    <AdminHistoryView rows={rows} loading={loading} error={error} />
  </section>
}
