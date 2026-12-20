import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, RefreshCw, UsersRound } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { BookingService } from '../booking/service'
import { cancelPersonalBooking } from '../booking/personal'
import type { Database } from '../lib/database.types'
import { type DayView, loadDaySchedule } from './service'
import { minuteLabel, roomSegments, shiftDay, todayIst, type Room, type VisibleBooking } from './model'

export type ScheduleState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; view: DayView }

function formatDay(day: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date(`${day}T12:00:00Z`))
}

function RoomCard({ room, bookings, canManage, selectedId, pendingId, onRequestCancel, onDismiss, onConfirm }: {
  room: Room; bookings: VisibleBooking[]; canManage: boolean; selectedId: string | null; pendingId: string | null
  onRequestCancel: (id: string) => void; onDismiss: () => void; onConfirm: (id: string) => void
}) {
  const segments = roomSegments(room, bookings)
  const opening = segments[0]?.startMinute ?? 480
  const closing = segments.at(-1)?.endMinute ?? 1200
  const length = closing - opening
  const occupied = segments.filter((segment) => segment.kind === 'booked').length
  return <section className="rs-card min-w-0 p-5 sm:p-6" aria-label={`${room.name} schedule`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold text-slate-950">{room.name}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600"><UsersRound size={14} aria-hidden="true" /> {room.capacity} seats</p>
      </div>
      <span className={`rounded-full px-3 py-1 text-xs font-medium ${occupied ? 'bg-indigo-50 text-indigo-800' : 'bg-emerald-50 text-emerald-800'}`}>
        {occupied ? `${occupied} ${occupied === 1 ? 'booking' : 'bookings'}` : 'Available all day'}
      </span>
    </div>
    <div className="mt-5" aria-hidden="true">
      <div className="flex h-3 overflow-hidden rounded-full bg-emerald-100">
        {segments.map((segment, index) => <span key={index} style={{ width: `${length ? (segment.endMinute - segment.startMinute) / length * 100 : 0}%` }}
          className={segment.kind === 'booked' ? 'bg-indigo-600' : 'bg-emerald-100'} />)}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-slate-500"><span>{minuteLabel(opening)}</span><span>{minuteLabel(closing)}</span></div>
    </div>
    <ol className="mt-4 space-y-2" aria-label={`${room.name} time periods`}>
      {segments.map((segment, index) => <li key={index} className={`flex min-w-0 flex-col gap-1 rounded-xl border px-3 py-3 sm:flex-row sm:items-start sm:gap-4 ${segment.kind === 'booked' ? 'border-indigo-100 bg-indigo-50/70' : 'border-slate-200 bg-slate-50'}`}>
        <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-700 sm:w-28">{minuteLabel(segment.startMinute)}–{minuteLabel(segment.endMinute)}</span>
        {segment.kind === 'available' ? <span className="text-sm text-emerald-800">Available</span> :
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{segment.booking.isPrivate ? 'Booked' : segment.booking.title}</p>
            {!segment.booking.isPrivate && <p className="mt-0.5 text-xs leading-5 text-slate-600">
              {[segment.booking.isMine ? 'Your booking' : null,
                segment.booking.attendeeCount === null ? null : `${segment.booking.attendeeCount} people`,
                segment.booking.bookerName, segment.booking.companyName].filter(Boolean).join(' · ')}
            </p>}
            {canManage && segment.booking.canCancel && segment.booking.bookingId && <>
              {selectedId !== segment.booking.bookingId ?
                <button type="button" className="mt-2 text-sm font-semibold text-rose-700 underline" onClick={() => onRequestCancel(segment.booking.bookingId!)}>Cancel booking</button> :
                <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
                  <p className="text-sm font-semibold text-rose-950">Cancel this booking?</p>
                  <p className="mt-1 text-xs text-rose-900">{segment.booking.title} · {room.name} · {minuteLabel(segment.startMinute)}–{minuteLabel(segment.endMinute)} IST</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="rs-button-secondary" disabled={pendingId === segment.booking.bookingId} onClick={onDismiss}>Keep booking</button>
                    <button type="button" className="rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                      disabled={pendingId === segment.booking.bookingId} onClick={() => onConfirm(segment.booking.bookingId!)}>
                      {pendingId === segment.booking.bookingId ? 'Cancelling…' : 'Yes, cancel booking'}
                    </button>
                  </div>
                </div>}
            </>}
          </div>}
      </li>)}
    </ol>
  </section>
}

export function DailyScheduleView({ day, state, canManage = false, selectedId = null, pendingId = null, notice = '',
  onDayChange, onRefresh, onRequestCancel = () => undefined, onDismiss = () => undefined, onConfirm = () => undefined }: {
  day: string
  state: ScheduleState
  canManage?: boolean
  selectedId?: string | null
  pendingId?: string | null
  notice?: string
  onDayChange: (day: string) => void
  onRefresh: () => void
  onRequestCancel?: (id: string) => void
  onDismiss?: () => void
  onConfirm?: (id: string) => void
}) {
  return <div>
    <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">Room availability</p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Daily room schedule</h1>
        <p className="mt-3 text-sm text-slate-600">All times are shown in centre-local time (IST).</p>
      </div>
      <span className="inline-flex items-center gap-2 self-start rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-600 sm:self-auto"><Clock3 size={15} aria-hidden="true" /> Open 08:00–20:00 IST</span>
    </div>
    <section className="rs-card mb-6 flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5" aria-label="Schedule date controls">
      <div className="min-w-0">
        <label htmlFor="schedule-day" className="rs-label">Select date</label>
        <input id="schedule-day" type="date" value={day} onChange={(event) => { if (event.target.value) onDayChange(event.target.value) }} className="rs-input max-w-56" />
        <p className="mt-2 text-xs text-slate-600">{formatDay(day)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="rs-button-secondary" aria-label="Previous day" onClick={() => onDayChange(shiftDay(day, -1))}><ChevronLeft size={18} aria-hidden="true" /></button>
        <button type="button" className="rs-button-secondary" onClick={() => onDayChange(todayIst())}>Today</button>
        <button type="button" className="rs-button-secondary" aria-label="Next day" onClick={() => onDayChange(shiftDay(day, 1))}><ChevronRight size={18} aria-hidden="true" /></button>
        <button type="button" className="rs-button-secondary" onClick={onRefresh}><RefreshCw size={16} aria-hidden="true" /> Refresh</button>
      </div>
    </section>

    {notice && <p role="status" className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-950">{notice}</p>}
    {state.status === 'loading' && <div role="status" className="rs-card flex items-center gap-3 p-6 text-sm text-slate-600"><CalendarDays size={19} className="text-indigo-600" aria-hidden="true" /> Loading the room schedule…</div>}
    {state.status === 'error' && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">{state.message} <button type="button" className="ml-2 font-semibold underline" onClick={onRefresh}>Try again</button></div>}
    {state.status === 'ready' && <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-700">{state.view.rooms.length} active rooms · {state.view.bookings.length} confirmed {state.view.bookings.length === 1 ? 'booking' : 'bookings'}</p>
        <div className="flex items-center gap-4 text-xs text-slate-600"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-emerald-200" /> Available</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-indigo-600" /> Booked</span></div>
      </div>
      {state.view.bookings.length === 0 && <p className="mb-5 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600">No meetings are booked for this day. All listed rooms are available during their opening hours.</p>}
      {state.view.rooms.length === 0 ? <p className="rs-card p-6 text-sm text-slate-600">No active rooms are available to display.</p> :
        <div className="grid gap-5 lg:grid-cols-2">{state.view.rooms.map((room) => <RoomCard key={room.id} room={room} bookings={state.view.bookings}
          canManage={canManage} selectedId={selectedId} pendingId={pendingId} onRequestCancel={onRequestCancel} onDismiss={onDismiss} onConfirm={onConfirm} />)}</div>}
    </>}
  </div>
}

export function DailySchedulePage({ client, booking, canManage = false, onCancelled, initialDay = todayIst(), refreshVersion = 0 }: {
  client: SupabaseClient<Database>
  booking: BookingService
  canManage?: boolean
  onCancelled?: (day: string) => void
  initialDay?: string
  refreshVersion?: number
}) {
  const [day, setDay] = useState(initialDay)
  const [requestVersion, setRequestVersion] = useState(0)
  const [state, setState] = useState<ScheduleState>({ status: 'loading' })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const pending = useRef(new Set<string>())
  useEffect(() => {
    let current = true
    void loadDaySchedule(client, booking, day).then((result) => {
      if (!current) return
      setState(result.ok ? { status: 'ready', view: result.value } : { status: 'error', message: result.message })
    })
    return () => { current = false }
  }, [client, booking, day, requestVersion, refreshVersion])
  const changeDay = (value: string) => { setSelectedId(null); setState({ status: 'loading' }); setDay(value) }
  const refresh = () => { setState({ status: 'loading' }); setRequestVersion((value) => value + 1) }
  const confirm = async (id: string) => {
    if (!canManage || selectedId !== id || pending.current.has(id)) return
    setPendingId(id)
    setNotice('')
    const result = await cancelPersonalBooking(booking, id, pending.current)
    setPendingId(null)
    if (result.ok) {
      setSelectedId(null)
      setNotice('Booking cancelled.')
      onCancelled?.(day)
      refresh()
    } else {
      setNotice(result.message)
      if (result.code === 'already_cancelled') { setSelectedId(null); refresh() }
    }
  }
  return <DailyScheduleView day={day} state={state} canManage={canManage} selectedId={selectedId} pendingId={pendingId} notice={notice}
    onDayChange={changeDay} onRefresh={refresh} onRequestCancel={(id) => { setNotice(''); setSelectedId(id) }}
    onDismiss={() => setSelectedId(null)} onConfirm={(id) => void confirm(id)} />
}
