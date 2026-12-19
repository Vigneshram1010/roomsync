import { useEffect, useRef, useState } from 'react'
import { CalendarDays, RefreshCw, UsersRound } from 'lucide-react'
import { istTime } from '../schedule/model'
import { cancelPersonalBooking, isUpcoming, splitPersonalBookings } from './personal'
import { BookingService, type PersonalBooking } from './service'

export type PersonalBookingsState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; rows: PersonalBooking[] }

function dateIst(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date(iso))
}

function bookingDay(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(iso))
  const part = (name: string) => parts.find((item) => item.type === name)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

function BookingCard({ row, now, selected, pending, onRequestCancel, onDismiss, onConfirm }: {
  row: PersonalBooking
  now: Date
  selected: boolean
  pending: boolean
  onRequestCancel: (id: string) => void
  onDismiss: () => void
  onConfirm: (row: PersonalBooking) => void
}) {
  const eligible = isUpcoming(row, now)
  const label = row.status === 'cancelled' ? 'Cancelled' : eligible
    ? new Date(row.starts_at).getTime() <= now.getTime() ? 'In progress' : 'Upcoming'
    : 'Completed'
  return <article className="rs-card p-5 sm:p-6" aria-label={`${row.title} booking`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="break-words text-lg font-semibold text-slate-950">{row.title}</h2>
        <p className="mt-1 text-sm font-medium text-indigo-700">{row.room_name}</p>
      </div>
      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${row.status === 'cancelled'
        ? 'bg-slate-100 text-slate-600' : eligible ? 'bg-indigo-50 text-indigo-800' : 'bg-slate-100 text-slate-700'}`}>
        {label}
      </span>
    </div>
    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
      <span className="inline-flex items-center gap-2"><CalendarDays size={16} aria-hidden="true" /> {dateIst(row.starts_at)} · {istTime(row.starts_at)}–{istTime(row.ends_at)} IST</span>
      <span className="inline-flex items-center gap-2"><UsersRound size={16} aria-hidden="true" /> {row.attendee_count} {row.attendee_count === 1 ? 'attendee' : 'attendees'}</span>
    </div>
    {eligible && !selected && <button type="button" className="rs-button-secondary mt-5" onClick={() => onRequestCancel(row.booking_id)}>Cancel booking</button>}
    {eligible && selected && <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4">
      <p className="text-sm font-semibold text-rose-950">Cancel this booking?</p>
      <p className="mt-1 text-sm text-rose-900">{row.room_name} · {dateIst(row.starts_at)} · {istTime(row.starts_at)}–{istTime(row.ends_at)} IST</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="rs-button-secondary" onClick={onDismiss} disabled={pending}>Keep booking</button>
        <button type="button" className="rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
          onClick={() => onConfirm(row)} disabled={pending}>{pending ? 'Cancelling…' : 'Yes, cancel booking'}</button>
      </div>
    </div>}
  </article>
}

export function PersonalBookingsView({ state, tab, onTabChange, selectedId, pendingId, notice, now,
  onRefresh, onRequestCancel, onDismiss, onConfirm }: {
  state: PersonalBookingsState
  tab: 'upcoming' | 'history'
  onTabChange: (tab: 'upcoming' | 'history') => void
  selectedId: string | null
  pendingId: string | null
  notice: string
  now: Date
  onRefresh: () => void
  onRequestCancel: (id: string) => void
  onDismiss: () => void
  onConfirm: (row: PersonalBooking) => void
}) {
  const groups = state.status === 'ready' ? splitPersonalBookings(state.rows, now) : null
  const visible = tab === 'upcoming' ? groups?.upcoming : groups?.pastAndCancelled
  return <div className="mx-auto max-w-6xl">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">Your reservations</p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">My bookings</h1>
        <p className="mt-3 text-sm text-slate-600">Your own room bookings, shown in IST.</p>
      </div>
      <button type="button" className="rs-button-secondary" onClick={onRefresh}><RefreshCw size={16} aria-hidden="true" /> Refresh</button>
    </div>
    {notice && <p role="status" className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-950">{notice}</p>}
    {state.status === 'loading' && <p role="status" className="rs-card p-6 text-sm text-slate-600">Loading your bookings…</p>}
    {state.status === 'error' && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">{state.message} <button type="button" className="ml-2 font-semibold underline" onClick={onRefresh}>Try again</button></div>}
    {groups && <>
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Booking views">
        <button type="button" className={tab === 'upcoming' ? 'rs-button-primary px-4 py-2.5' : 'rs-button-secondary'}
          aria-pressed={tab === 'upcoming'} onClick={() => onTabChange('upcoming')}>Upcoming ({groups.upcoming.length})</button>
        <button type="button" className={tab === 'history' ? 'rs-button-primary px-4 py-2.5' : 'rs-button-secondary'}
          aria-pressed={tab === 'history'} onClick={() => onTabChange('history')}>Past &amp; cancelled ({groups.pastAndCancelled.length})</button>
      </div>
      {visible?.length === 0 ? <p className="rs-card p-6 text-sm text-slate-600">{tab === 'upcoming'
        ? 'You have no upcoming bookings.' : 'You have no past or cancelled bookings.'}</p> :
        <div className="grid gap-4 lg:grid-cols-2">{visible?.map((row) => <BookingCard key={row.booking_id} row={row} now={now}
          selected={selectedId === row.booking_id} pending={pendingId === row.booking_id}
          onRequestCancel={onRequestCancel} onDismiss={onDismiss} onConfirm={onConfirm} />)}</div>}
    </>}
  </div>
}

export function PersonalBookingsPage({ booking, active, refreshVersion, onCancelled }: {
  booking: BookingService
  active: boolean
  refreshVersion: number
  onCancelled: (day: string) => void
}) {
  const [state, setState] = useState<PersonalBookingsState>({ status: 'loading' })
  const [tab, setTab] = useState<'upcoming' | 'history'>('upcoming')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [reloadVersion, setReloadVersion] = useState(0)
  const [now, setNow] = useState(() => new Date())
  const pending = useRef(new Set<string>())
  useEffect(() => {
    if (!active) return
    let current = true
    void booking.myBookings().then((result) => {
      if (!current) return
      setNow(new Date())
      setState(result.ok ? { status: 'ready', rows: result.value } : { status: 'error', message: result.message })
    })
    return () => { current = false }
  }, [booking, active, refreshVersion, reloadVersion])
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [active])
  const refresh = () => { setState({ status: 'loading' }); setReloadVersion((value) => value + 1) }
  const confirm = async (row: PersonalBooking) => {
    if (pending.current.has(row.booking_id)) return
    setPendingId(row.booking_id)
    setNotice('')
    const result = await cancelPersonalBooking(booking, row.booking_id, pending.current)
    setPendingId(null)
    if (result.ok) {
      setSelectedId(null)
      setNotice(`${row.title} was cancelled.`)
      onCancelled(bookingDay(row.starts_at))
      refresh()
    } else {
      setNotice(result.message)
      if (result.code === 'already_cancelled') { setSelectedId(null); refresh() }
    }
  }
  return <PersonalBookingsView state={state} tab={tab} onTabChange={setTab}
    selectedId={selectedId} pendingId={pendingId} notice={notice} now={now}
    onRefresh={refresh} onRequestCancel={(id) => { setNotice(''); setSelectedId(id) }}
    onDismiss={() => setSelectedId(null)} onConfirm={(row) => void confirm(row)} />
}
