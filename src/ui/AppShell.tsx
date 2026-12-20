import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowRight, CalendarDays, ChevronRight, History, LayoutDashboard, LogOut, MessageSquareText, Monitor, NotebookTabs, ShieldCheck, UserRound } from 'lucide-react'
import { AdminHistoryPage } from '../admin/AdminHistoryPage'
import type { AuthenticatedApplicationUser } from '../auth/types'
import { AssistantService } from '../assistant/service'
import { BookingAssistantPage } from '../assistant/BookingAssistantPage'
import { BookingService } from '../booking/service'
import { PersonalBookingsPage } from '../booking/PersonalBookingsPage'
import { getSupabaseClient } from '../lib/supabase'
import { DailySchedulePage } from '../schedule/DailySchedulePage'
import { TabletDisplay } from '../schedule/TabletDisplay'
import { todayIst } from '../schedule/model'
import { subscribeScheduleRevision, type ScheduleConnection } from '../schedule/realtime'
import { Brand } from './Brand'

type Page = 'workspace' | 'assistant' | 'schedule' | 'bookings' | 'tablet' | 'history'

const navigation = [
  { id: 'workspace', label: 'Workspace', icon: LayoutDashboard },
  { id: 'assistant', label: 'Booking assistant', icon: MessageSquareText },
  { id: 'schedule', label: 'Room schedule', icon: CalendarDays },
  { id: 'bookings', label: 'My bookings', icon: NotebookTabs },
  { id: 'tablet', label: 'Room display', icon: Monitor },
  { id: 'history', label: 'Admin history', icon: History },
] as const

function centreDate() {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date())
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
}

function NavItems({ current, setPage, admin, mobile = false }: { current: Page; setPage: (page: Page) => void; admin: boolean; mobile?: boolean }) {
  return navigation.filter((item) => admin || item.id !== 'history').map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setPage(id)}
    aria-current={current === id ? 'page' : undefined}
    className={mobile
      ? `flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-center text-[11px] font-medium leading-tight sm:flex-row sm:justify-center sm:gap-2 sm:text-sm ${current === id ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`
      : `flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${current === id ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>
    <Icon size={mobile ? 18 : 19} strokeWidth={1.9} aria-hidden="true" />
    <span>{label}</span>
  </button>)
}

function UserIdentity({ user }: { user: AuthenticatedApplicationUser }) {
  const role = user.profile.role === 'admin' ? 'Centre admin' : 'Member'
  return <div className="flex min-w-0 items-center gap-3">
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-800" aria-hidden="true">{initials(user.profile.fullName)}</span>
    <div className="min-w-0">
      <p className="truncate text-sm font-semibold text-slate-900">{user.profile.fullName}</p>
      <p className="truncate text-xs text-slate-500">{user.profile.company?.name ?? 'RoomSync centre'} · {role}</p>
    </div>
  </div>
}

function Panel({ icon, title, description, children }: { icon: ReactNode; title: string; description: string; children?: ReactNode }) {
  return <section className="rs-card min-w-0 p-5 sm:p-6">
    <span className="mb-5 flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700" aria-hidden="true">{icon}</span>
    <h2 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h2>
    <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
    {children}
  </section>
}

function Workspace({ user, setPage }: { user: AuthenticatedApplicationUser; setPage: (page: Page) => void }) {
  const firstName = user.profile.fullName.split(' ')[0]
  return <>
    <div className="mb-8 flex flex-col gap-5 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">Your workspace</p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Welcome, {firstName}</h1>
        <p className="mt-3 text-sm text-slate-600 sm:text-base">A calm place to plan your next meeting.</p>
      </div>
      <p className="inline-flex items-center gap-2 self-start rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-600 shadow-sm sm:self-auto">
        <CalendarDays size={16} aria-hidden="true" /> <span>{centreDate()} · IST</span>
      </p>
    </div>

    <section className="relative mb-6 overflow-hidden rounded-2xl bg-[#243b80] px-6 py-8 text-white shadow-sm sm:px-9 sm:py-10" aria-labelledby="workspace-intro">
      <div className="pointer-events-none absolute -right-10 -top-20 size-72 rounded-full border border-white/10" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-24 top-0 size-72 rounded-full border border-white/10" aria-hidden="true" />
      <div className="relative max-w-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-200">RoomSync</p>
        <h2 id="workspace-intro" className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Your meetings, thoughtfully organized.</h2>
        <p className="mt-3 text-sm leading-6 text-indigo-100">Find your way to the assistant, room schedule and personal bookings from one workspace.</p>
      </div>
    </section>

    <div className="grid gap-5 lg:grid-cols-2">
      <Panel icon={<MessageSquareText size={21} />} title="Booking assistant"
        description="Describe your meeting, review the proposed room and confirm only when the details are right.">
        <button type="button" className="rs-text-action mt-6" onClick={() => setPage('assistant')}>Open booking assistant <ArrowRight size={16} aria-hidden="true" /></button>
      </Panel>
      <Panel icon={<CalendarDays size={21} />} title="Daily room schedule"
        description="See each active room's available and booked periods for a centre-local date.">
        <button type="button" className="rs-text-action mt-6" onClick={() => setPage('schedule')}>View room schedule <ArrowRight size={16} aria-hidden="true" /></button>
      </Panel>
      <Panel icon={<NotebookTabs size={21} />} title="My bookings"
        description="Review your upcoming and past reservations, and cancel an eligible booking.">
        <button type="button" className="rs-text-action mt-6" onClick={() => setPage('bookings')}>View my bookings <ArrowRight size={16} aria-hidden="true" /></button>
      </Panel>
      <Panel icon={<ShieldCheck size={21} />} title="Private by design"
        description="Your account is linked to a verified application profile. Booking permissions and room rules are enforced by the server.">
        <p className="mt-6 inline-flex items-center gap-2 text-xs font-medium text-slate-500"><UserRound size={15} aria-hidden="true" /> {user.profile.company?.name ?? 'RoomSync centre'} · {user.profile.role === 'admin' ? 'Centre admin' : 'Member'}</p>
      </Panel>
    </div>
  </>
}

export function AppShell({ user, onSignOut }: { user: AuthenticatedApplicationUser; onSignOut: () => Promise<void> }) {
  const [page, setPage] = useState<Page>('workspace')
  const [scheduleRefresh, setScheduleRefresh] = useState(0)
  const [liveRefresh, setLiveRefresh] = useState(0)
  const [bookingsRefresh, setBookingsRefresh] = useState(0)
  const [realtimeAttempt, setRealtimeAttempt] = useState(0)
  const [realtimeConnection, setRealtimeConnection] = useState<ScheduleConnection>('connecting')
  const [scheduleDay, setScheduleDay] = useState(todayIst)
  const clientResult = getSupabaseClient()
  const client = clientResult.ok ? clientResult.client : null
  const services = useMemo(() => client ? {
    booking: new BookingService(client), assistant: new AssistantService(client),
  } : null, [client])
  const onScheduleRevision = useCallback(() => {
    setLiveRefresh((value) => value + 1)
    setBookingsRefresh((value) => value + 1)
  }, [])
  useEffect(() => {
    if (!client) return
    return subscribeScheduleRevision(client, onScheduleRevision, setRealtimeConnection)
  }, [client, onScheduleRevision, realtimeAttempt])
  useEffect(() => {
    if (!client) return
    const refreshOnReturn = () => { if (document.visibilityState === 'visible') onScheduleRevision() }
    window.addEventListener('focus', refreshOnReturn)
    document.addEventListener('visibilitychange', refreshOnReturn)
    return () => {
      window.removeEventListener('focus', refreshOnReturn)
      document.removeEventListener('visibilitychange', refreshOnReturn)
    }
  }, [client, onScheduleRevision])
  const onLocalMutation = (day: string) => {
    setScheduleDay(day)
    setScheduleRefresh((value) => value + 1)
    setBookingsRefresh((value) => value + 1)
  }
  if (!client || !services) return <main role="alert" className="p-8 text-slate-800">RoomSync could not connect to the booking service. Check the application configuration and reload.</main>
  if (page === 'tablet') return <TabletDisplay client={client} booking={services.booking} refreshVersion={liveRefresh}
    onExit={() => setPage('workspace')} />
  return <div className="min-h-screen bg-[#f5f7fb] text-slate-900 lg:flex">
    <a href="#main-content" className="rs-skip-link">Skip to main content</a>
    <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white px-4 py-7 lg:sticky lg:top-0 lg:flex lg:h-screen lg:overflow-y-auto xl:w-72" aria-label="Application sidebar">
      <div className="px-3"><Brand /></div>
      <p className="mb-3 mt-12 px-3 text-[11px] font-semibold uppercase tracking-[0.15em] text-slate-400">Navigate</p>
      <nav aria-label="Primary navigation" className="space-y-1"><NavItems current={page} setPage={setPage} admin={user.profile.role === 'admin'} /></nav>
      <div className="mt-auto border-t border-slate-200 px-2 pt-5">
        <UserIdentity user={user} />
        <button type="button" onClick={() => void onSignOut()} className="mt-5 flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
          <LogOut size={18} aria-hidden="true" /> Sign out
        </button>
      </div>
    </aside>

    <div className="min-w-0 flex-1">
      <header className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6 lg:px-9 lg:py-5">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="lg:hidden"><Brand /></div>
          <p className="hidden text-sm font-medium text-slate-500 lg:block">RoomSync <ChevronRight size={14} className="mx-1 inline" aria-hidden="true" /> {navigation.find((item) => item.id === page)?.label}</p>
          <div className="flex min-w-0 items-center gap-3 lg:hidden">
            <button type="button" onClick={() => void onSignOut()} aria-label="Sign out" title="Sign out"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"><LogOut size={19} aria-hidden="true" /></button>
          </div>
          <p className="hidden text-xs font-medium text-slate-500 lg:block">{user.email}</p>
        </div>
      </header>
      <nav aria-label="Mobile navigation" className="flex flex-wrap justify-around gap-1 border-b border-slate-200 bg-white px-2 py-2 lg:hidden"><NavItems current={page} setPage={setPage} admin={user.profile.role === 'admin'} mobile /></nav>
      <div className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6 lg:hidden" aria-label="Signed-in account"><UserIdentity user={user} /></div>
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-9 lg:py-12">
        {realtimeConnection === 'disconnected' && <p role="status" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          Live updates are paused. Refresh the schedule or <button type="button" className="font-semibold underline" onClick={() => setRealtimeAttempt((value) => value + 1)}>retry connection</button>.
        </p>}
        {page === 'workspace' && <Workspace user={user} setPage={setPage} />}
        <div hidden={page !== 'assistant'}><BookingAssistantPage assistant={services.assistant} booking={services.booking}
          onCreated={onLocalMutation} /></div>
        <div hidden={page !== 'schedule'}><DailySchedulePage key={scheduleRefresh} client={client} booking={services.booking}
          canManage={user.profile.role === 'admin'} onCancelled={() => setBookingsRefresh((value) => value + 1)}
          initialDay={scheduleDay} refreshVersion={liveRefresh} /></div>
        <div hidden={page !== 'bookings'}><PersonalBookingsPage booking={services.booking} active={page === 'bookings'}
          refreshVersion={bookingsRefresh} onCancelled={onLocalMutation} /></div>
        {page === 'history' && user.profile.role === 'admin' && <AdminHistoryPage client={client} />}
      </main>
    </div>
  </div>
}
