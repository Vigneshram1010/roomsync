import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, CheckCircle2, Clock3, MessageSquareText, ShieldCheck, Sparkles, UsersRound } from 'lucide-react'
import { BookingService, type BookingConfirmation } from '../booking/service'
import { istTime } from '../schedule/model'
import { editIntent, confirmProposal, type EditableField } from './flow'
import { emptyIntent, type BookingIntent } from './intent'
import { AssistantService, type AssistantOutcome } from './service'
import { findAlternatives, type Alternative } from './alternatives'
import { getSupabaseClient } from '../lib/supabase'

function displayDate(day: string) {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${day}T12:00:00Z`))
}

function editableFrom(outcome: AssistantOutcome): BookingIntent | null {
  if (!('intent' in outcome)) return null
  return outcome.kind === 'proposal'
    ? { ...outcome.intent, title: outcome.proposal.title,
      preferred_room_name: outcome.proposal.roomName }
    : outcome.intent
}

type SavedBooking = { row: BookingConfirmation; roomName: string }

export function BookingAssistantPage({ assistant, booking, onCreated }: {
  assistant: AssistantService
  booking: BookingService
  onCreated: (day: string) => void
}) {
  const [request, setRequest] = useState('')
  const [intent, setIntent] = useState<BookingIntent | null>(null)
  const [outcome, setOutcome] = useState<AssistantOutcome | null>(null)
  const [needsCheck, setNeedsCheck] = useState(false)
  const [busy, setBusy] = useState<'interpret' | 'check' | 'confirm' | null>(null)
  const [notice, setNotice] = useState('')
  const [saved, setSaved] = useState<SavedBooking | null>(null)
  const [alternatives, setAlternatives] = useState<Alternative[]>([])
  const version = useRef(0)
  const confirmationGate = useRef(false)
  useEffect(() => () => { version.current++ }, [])

  const changeRequest = (value: string) => {
    version.current++
    setRequest(value)
    setOutcome(null)
    setNeedsCheck(intent !== null)
    setNotice(intent ? 'Request changed. Interpret it again, or review the existing details manually.' : '')
    setSaved(null)
    setAlternatives([])
    if (busy !== 'confirm') setBusy(null)
  }

  const interpret = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy === 'confirm') return
    if (!request.trim()) { setNotice('Describe the meeting you want to book.'); return }
    const current = ++version.current
    setBusy('interpret')
    setNotice('')
    setSaved(null)
    setAlternatives([])
    const result = await assistant.analyze(request)
    if (current !== version.current) return
    setOutcome(result)
    setIntent(editableFrom(result))
    setNeedsCheck(false)
    setBusy(null)
    if (result.kind === 'no_room') {
      const client = getSupabaseClient()
      if (client.ok) {
        try {
          const options = await findAlternatives(client.client, booking, result.intent)
          if (current === version.current) setAlternatives(options)
        } catch { /* Manual editing remains available. */ }
      }
    }
  }

  const startManual = () => {
    version.current++
    setIntent((previous) => previous ?? emptyIntent())
    setOutcome(null)
    setNeedsCheck(true)
    setBusy(null)
    setNotice('')
    setSaved(null)
    setAlternatives([])
  }

  const changeField = (field: EditableField, value: string) => {
    if (busy === 'confirm') return
    version.current++
    setIntent((previous) => editIntent(previous ?? emptyIntent(), field, value))
    setOutcome(null)
    setNeedsCheck(true)
    setNotice('')
    setSaved(null)
    setAlternatives([])
    setBusy(null)
  }

  const checkAvailability = async () => {
    if (!intent || busy === 'confirm') return
    const current = ++version.current
    setBusy('check')
    setNotice('')
    const result = await assistant.revalidate(intent)
    if (current !== version.current) return
    setOutcome(result)
    setIntent(editableFrom(result))
    setNeedsCheck(false)
    setBusy(null)
    if (result.kind === 'no_room') {
      const client = getSupabaseClient()
      if (client.ok) {
        try {
          const options = await findAlternatives(client.client, booking, intent)
          if (current === version.current) setAlternatives(options)
        } catch { /* The editable form remains available when suggestions fail. */ }
      }
    }
  }

  const selectAlternative = async (option: Alternative) => {
    if (!intent || busy) return
    const updated = editIntent(editIntent(intent, 'preferred_room_name', option.roomName), 'start_time', option.startTime)
    const current = ++version.current
    setIntent(updated)
    setAlternatives([])
    setOutcome(null)
    setNeedsCheck(true)
    setBusy('check')
    const result = await assistant.revalidate(updated)
    if (current !== version.current) return
    setOutcome(result)
    setIntent(editableFrom(result))
    setNeedsCheck(false)
    setBusy(null)
  }

  const confirm = async () => {
    if (needsCheck || outcome?.kind !== 'proposal' || confirmationGate.current) return
    const proposal = outcome.proposal
    setBusy('confirm')
    setNotice('')
    const result = await confirmProposal(booking, proposal, confirmationGate)
    if (result.ok) {
      setSaved({ row: result.value, roomName: proposal.roomName })
      setOutcome(null)
      setNeedsCheck(false)
      onCreated(proposal.date)
    } else {
      setNotice(result.message)
      setNeedsCheck(true)
      setOutcome(null)
      if (result.code === 'conflict' && intent) {
        const client = getSupabaseClient()
        if (client.ok) {
          try { setAlternatives(await findAlternatives(client.client, booking, intent)) } catch { setAlternatives([]) }
        }
      }
    }
    setBusy(null)
  }

  return <div className="mx-auto max-w-6xl">
    <div className="mb-8">
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">Plan a meeting</p>
      <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Booking assistant</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Describe what you need, review the details, then confirm. RoomSync never books a room until you select Confirm Booking.</p>
    </div>

    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <section className="rs-card p-5 sm:p-6" aria-labelledby="request-heading">
        <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700"><MessageSquareText size={22} aria-hidden="true" /></span>
        <h2 id="request-heading" className="text-lg font-semibold text-slate-950">Describe your meeting</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Include the date, start time, duration and number of people. A room name is optional.</p>
        <form onSubmit={interpret} className="mt-5">
          <label htmlFor="booking-request" className="rs-label">Your request</label>
          <textarea id="booking-request" rows={5} maxLength={500} value={request} disabled={busy === 'confirm'}
            onChange={(event) => changeRequest(event.target.value)} className="rs-input rs-textarea"
            placeholder="Book a room for six people tomorrow at 3 PM for one hour" />
          <div className="mt-2 flex justify-between text-xs text-slate-500"><span>One meeting at a time</span><span>{request.length}/500</span></div>
          <button type="submit" disabled={busy === 'confirm' || busy === 'interpret'} className="rs-button-primary mt-5 flex w-full items-center justify-center gap-2 px-5 py-3">
            <Sparkles size={17} aria-hidden="true" /> {busy === 'interpret' ? 'Interpreting…' : 'Interpret request'}
          </button>
        </form>
        <button type="button" onClick={startManual} disabled={busy === 'confirm'} className="rs-text-action mt-5">Enter details manually <ArrowRight size={16} aria-hidden="true" /></button>
        <p className="mt-6 flex items-start gap-2 border-t border-slate-100 pt-5 text-xs leading-5 text-slate-500"><ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> Availability and booking rules are checked by RoomSync before confirmation.</p>
      </section>

      <section className="rs-card min-w-0 p-5 sm:p-6" aria-labelledby="review-heading">
        <div className="flex items-center justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-indigo-700">Step 2</p><h2 id="review-heading" className="mt-1 text-lg font-semibold text-slate-950">Review booking details</h2></div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">IST</span>
        </div>
        {!intent && !outcome && !saved && <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm leading-6 text-slate-600">Your interpreted or manually entered booking details will appear here.</div>}
        {busy === 'interpret' && <p role="status" className="mt-5 text-sm text-indigo-700">Interpreting your request…</p>}
        {outcome && outcome.kind !== 'proposal' && <div role={outcome.kind === 'needs_clarification' ? 'status' : 'alert'} className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
          {outcome.message}
        </div>}
        {alternatives.length > 0 && <section aria-label="Available alternatives" className="mt-5">
          <h3 className="text-sm font-semibold">Available alternatives</h3>
          <p className="mt-1 text-xs text-slate-600">Select one to recheck availability, then review it before confirming.</p>
          <div className="mt-3 grid gap-2">{alternatives.map((option) =>
            <button key={`${option.roomId}-${option.startTime}`} type="button" disabled={busy !== null}
              onClick={() => void selectAlternative(option)} className="rs-button-secondary text-left">
              {option.roomName} · {option.startTime} IST · {option.capacity} seats
            </button>)}</div>
        </section>}
        {notice && <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-900">{notice}</p>}
        {outcome?.kind === 'ai_failure' && <button type="button" className="rs-button-secondary mt-4" onClick={startManual}>Continue with manual entry</button>}
        {outcome?.kind === 'unsupported' && <button type="button" className="rs-button-secondary mt-4" onClick={startManual}>Prepare one booking manually</button>}

        {intent && <div className="mt-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label htmlFor="meeting-title" className="rs-label">Meeting title</label><input id="meeting-title" className="rs-input" maxLength={120} value={intent.title ?? ''} disabled={busy === 'confirm'} placeholder="Meeting" onChange={(event) => changeField('title', event.target.value)} /></div>
            <div><label htmlFor="attendee-count" className="rs-label">Attendees</label><input id="attendee-count" className="rs-input" type="number" min="1" step="1" value={intent.attendee_count ?? ''} disabled={busy === 'confirm'} onChange={(event) => changeField('attendee_count', event.target.value)} /></div>
            <div><label htmlFor="meeting-date" className="rs-label">Date (IST)</label><input id="meeting-date" className="rs-input" type="date" value={intent.date ?? ''} disabled={busy === 'confirm'} onChange={(event) => changeField('date', event.target.value)} /></div>
            <div><label htmlFor="start-time" className="rs-label">Start time (HH:mm IST)</label><input id="start-time" className="rs-input" inputMode="numeric" placeholder="15:00" value={intent.start_time ?? ''} disabled={busy === 'confirm'} onChange={(event) => changeField('start_time', event.target.value)} /></div>
            <div><label htmlFor="duration" className="rs-label">Duration (minutes)</label><input id="duration" className="rs-input" type="number" min="15" step="15" value={intent.duration_minutes ?? ''} disabled={busy === 'confirm'} onChange={(event) => changeField('duration_minutes', event.target.value)} /></div>
            <div className="sm:col-span-2"><label htmlFor="room-preference" className="rs-label">Room name (optional)</label><input id="room-preference" className="rs-input" maxLength={80} value={intent.preferred_room_name ?? ''} disabled={busy === 'confirm'} placeholder="Leave blank to select the smallest available room" onChange={(event) => changeField('preferred_room_name', event.target.value)} /></div>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-500">Opening hours 08:00–20:00 IST · Minimum 15 minutes · Start and end on 15-minute boundaries. Times are never rounded.</p>
          {(needsCheck || outcome?.kind !== 'proposal') && <button type="button" onClick={() => void checkAvailability()} disabled={busy !== null} className="rs-button-primary mt-5 flex w-full items-center justify-center gap-2 px-5 py-3">
            <Clock3 size={17} aria-hidden="true" /> {busy === 'check' ? 'Checking…' : 'Check availability'}
          </button>}
        </div>}

        {outcome?.kind === 'proposal' && !needsCheck && !saved && <div className="mt-6 rounded-xl border border-indigo-200 bg-indigo-50/70 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-indigo-900"><CheckCircle2 size={18} aria-hidden="true" /> Ready to confirm</p>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">Room</dt><dd className="font-semibold text-slate-900">{outcome.proposal.roomName}</dd></div>
            <div><dt className="text-slate-500">Capacity</dt><dd className="flex items-center gap-1 font-semibold text-slate-900"><UsersRound size={15} aria-hidden="true" /> {outcome.proposal.capacity} seats</dd></div>
            <div><dt className="text-slate-500">Date</dt><dd className="font-semibold text-slate-900">{displayDate(outcome.proposal.date)}</dd></div>
            <div><dt className="text-slate-500">Time</dt><dd className="font-semibold text-slate-900">{outcome.proposal.startTime}–{istTime(outcome.proposal.endsAt)} IST</dd></div>
          </dl>
          <p className="mt-4 text-xs leading-5 text-indigo-900">Availability can change until the booking is confirmed. The server checks the slot again.</p>
          <button type="button" onClick={() => void confirm()} disabled={busy !== null} className="rs-button-primary mt-5 flex w-full items-center justify-center gap-2 px-5 py-3">
            {busy === 'confirm' ? 'Confirming…' : 'Confirm Booking'}
          </button>
        </div>}

        {saved && <div role="status" className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
          <p className="flex items-center gap-2 text-base font-semibold"><CheckCircle2 size={19} aria-hidden="true" /> Booking confirmed</p>
          <p className="mt-3 text-sm font-medium">{saved.row.title} · {saved.roomName}</p>
          <p className="mt-1 text-sm">{displayDate(saved.row.starts_at.slice(0, 10))} · {istTime(saved.row.starts_at)}–{istTime(saved.row.ends_at)} IST · {saved.row.attendee_count} people</p>
        </div>}
      </section>
    </div>
  </div>
}
