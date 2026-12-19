import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { BookingService } from '../booking/service'
import type { Database } from '../lib/database.types'
import { todayIst, type Room, type VisibleBooking } from './model'
import { loadDaySchedule } from './service'
import { tabletStatus } from './tablet'

export function TabletDisplay({ client, booking, refreshVersion, onExit }: {
  client: SupabaseClient<Database>; booking: BookingService; refreshVersion: number; onExit: () => void
}) {
  const [now, setNow] = useState(() => new Date())
  const [day, setDay] = useState(() => todayIst())
  const [rooms, setRooms] = useState<Room[]>([])
  const [bookings, setBookings] = useState<VisibleBooking[]>([])
  const [roomId, setRoomId] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [poll, setPoll] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => {
      const time = new Date()
      setNow(time)
      setDay(todayIst(time))
    }, 30_000)
    return () => window.clearInterval(id)
  }, [])
  useEffect(() => {
    const id = window.setInterval(() => setPoll((value) => value + 1), 60_000)
    return () => window.clearInterval(id)
  }, [])
  useEffect(() => {
    let active = true
    loadDaySchedule(client, booking, day).then((result) => {
      if (!active) return
      setLoading(false)
      if (!result.ok) { setError(result.message); return }
      setError('')
      setRooms(result.value.rooms)
      setBookings(result.value.bookings)
      setRoomId((previous) => result.value.rooms.some((room) => room.id === previous)
        ? previous : result.value.rooms[0]?.id ?? '')
    })
    return () => { active = false }
  }, [client, booking, day, refreshVersion, poll])
  const room = rooms.find((item) => item.id === roomId)
  const status = room ? tabletStatus(room, bookings, now) : null
  return <main className="fixed inset-0 z-50 overflow-auto bg-slate-950 p-6 text-white sm:p-10" aria-label="Room-door display">
    <div className="mx-auto flex min-h-full max-w-6xl flex-col">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-sm uppercase tracking-widest text-indigo-200">RoomSync · Room display</p>
          <h1 className="mt-3 text-4xl font-bold sm:text-6xl">{room?.name ?? 'Select a room'}</h1></div>
        <button type="button" onClick={onExit} className="rounded-xl border border-slate-500 px-4 py-2">Exit display</button>
      </div>
      <label className="mt-8 max-w-sm text-sm">Displayed room
        <select aria-label="Displayed room" className="mt-2 w-full rounded-xl bg-white p-3 text-slate-950" value={roomId}
          onChange={(event) => setRoomId(event.target.value)}>
          {rooms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
      {loading && <p role="status" className="mt-8">Loading room status…</p>}
      {error && <p role="alert" className="mt-8">{error}</p>}
      {!loading && !error && room && status && <div className="my-auto py-16">
        <p className={`text-6xl font-bold sm:text-8xl ${status.occupied ? 'text-amber-300' : 'text-emerald-300'}`}>
          {status.occupied ? 'Occupied' : status.closed ? 'Closed' : 'Available'}</p>
        <p className="mt-8 text-2xl sm:text-3xl">{status.occupied
          ? `Available at ${status.until} IST`
          : status.closed ? `Opening hours ${room.opening_time.slice(0, 5)}–${room.closing_time.slice(0, 5)} IST`
            : status.nextAt ? `Next occupied at ${status.nextAt} IST` : 'No upcoming booking today'}</p>
      </div>}
      <p className="mt-auto border-t border-slate-700 pt-6 text-xl">
        {new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'full', timeStyle: 'medium' }).format(now)} IST
      </p>
    </div>
  </main>
}
