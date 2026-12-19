import { useState, type FormEvent } from 'react'
import { ArrowRight, CalendarDays, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react'
import type { AuthErrorKind } from '../auth/types'
import { Brand } from './Brand'

const errors: Record<AuthErrorKind, string> = {
  configuration: 'RoomSync is not configured on this device. Ask the administrator to check the Supabase connection settings.',
  invalid_credentials: 'The email or password is incorrect. Check your details and try again.',
  missing_profile: 'Your account is signed in but has no RoomSync profile. Ask the administrator to complete your access, then try again.',
  expired_session: 'Your session has expired. Sign in again to continue.',
  network: 'We could not reach the sign-in service. Check your connection and try again.',
  unknown: 'Sign-in could not be completed. Please try again.',
}

type Props = {
  initializing: boolean
  busy: boolean
  error?: AuthErrorKind
  onSignIn: (email: string, password: string) => Promise<void>
}

export function LoginScreen({ initializing, busy, error, onSignIn }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [localError, setLocalError] = useState('')

  const emailInvalid = submitted && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const passwordInvalid = submitted && !password

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    setLocalError('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !password || busy || error === 'configuration') return
    try {
      await onSignIn(email.trim(), password)
    } catch {
      setLocalError('Sign-in could not be completed. Please try again.')
    }
  }

  return <main className="min-h-screen bg-[#f5f7fb] lg:grid lg:grid-cols-[minmax(360px,0.95fr)_minmax(480px,1.05fr)]">
    <section className="relative hidden min-h-screen flex-col overflow-hidden bg-[#172554] px-12 py-11 text-white lg:flex xl:px-20" aria-label="RoomSync introduction">
      <div className="absolute -right-36 top-8 size-96 rounded-full border border-white/10" aria-hidden="true" />
      <div className="absolute -right-16 top-28 size-96 rounded-full border border-white/10" aria-hidden="true" />
      <div className="relative z-10 flex items-center gap-3 text-xl font-bold tracking-tight">
        <span className="flex size-10 items-center justify-center rounded-xl bg-white/15"><CalendarDays size={22} aria-hidden="true" /></span>
        RoomSync
      </div>
      <div className="relative z-10 my-auto max-w-lg pb-14">
        <p className="mb-5 inline-flex items-center rounded-full border border-indigo-300/30 bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-100">A clearer way to meet</p>
        <h2 className="text-5xl font-semibold leading-[1.12] tracking-tight xl:text-6xl">Make room for<br /><span className="text-[#c7d2fe]">what matters.</span></h2>
        <p className="mt-7 max-w-md text-base leading-7 text-indigo-100/80">A focused workspace for finding rooms, preparing meetings and keeping your day organized.</p>
        <div className="mt-12 grid max-w-sm grid-cols-2 gap-3" aria-hidden="true">
          <div className="rounded-2xl border border-white/15 bg-white/10 p-5"><CalendarDays size={24} className="text-indigo-200" /><p className="mt-6 text-sm font-medium">One clear schedule</p></div>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-5"><ShieldCheck size={24} className="text-indigo-200" /><p className="mt-6 text-sm font-medium">Secure by design</p></div>
        </div>
      </div>
      <p className="relative z-10 text-xs text-indigo-200/70">Your meeting workspace, in sync.</p>
    </section>

    <section className="flex min-h-screen items-center justify-center px-5 py-9 sm:px-10 lg:px-14" aria-label="Sign in">
      <div className="w-full max-w-[430px]">
        <div className="mb-11 lg:hidden"><Brand /></div>
        {initializing ? <div role="status" aria-live="polite" className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <span className="mb-5 block size-9 animate-spin rounded-full border-2 border-indigo-100 border-t-indigo-700" aria-hidden="true" />
          <h1 className="text-xl font-semibold text-slate-900">Restoring your session</h1>
          <p className="mt-2 text-sm text-slate-600">Checking your RoomSync access…</p>
        </div> : <>
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">Welcome back</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Sign in to RoomSync</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">Use your workspace account to continue.</p>
          </div>
          {(error || localError) && <div role="alert" className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-900">
            {localError || (error && errors[error])}
          </div>}
          <form onSubmit={submit} noValidate className="space-y-5">
            <div>
              <label htmlFor="email" className="rs-label">Email address</label>
              <input id="email" name="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="none"
                value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={emailInvalid}
                aria-describedby={emailInvalid ? 'email-error' : undefined} disabled={busy || error === 'configuration'}
                placeholder="you@company.com" className="rs-input" />
              {emailInvalid && <p id="email-error" className="mt-2 text-sm text-rose-700">Enter a valid email address.</p>}
            </div>
            <div>
              <div className="flex items-center justify-between"><label htmlFor="password" className="rs-label">Password</label><LockKeyhole size={15} className="text-slate-400" aria-hidden="true" /></div>
              <div className="relative">
                <input id="password" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password"
                  value={password} onChange={(event) => setPassword(event.target.value)} aria-invalid={passwordInvalid}
                  aria-describedby={passwordInvalid ? 'password-error' : undefined} disabled={busy || error === 'configuration'}
                  placeholder="Enter your password" className="rs-input rs-password" />
                <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible}
                  disabled={busy || error === 'configuration'} onClick={() => setVisible(!visible)}
                  className="absolute inset-y-0 right-1 flex w-10 items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 disabled:opacity-50">
                  {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </button>
              </div>
              {passwordInvalid && <p id="password-error" className="mt-2 text-sm text-rose-700">Enter your password.</p>}
            </div>
            <button type="submit" disabled={busy || error === 'configuration'} className="rs-button-primary flex w-full items-center justify-center gap-2 py-3.5">
              {busy ? 'Signing in…' : 'Sign in'} {!busy && <ArrowRight size={18} aria-hidden="true" />}
            </button>
          </form>
          <p className="mt-9 border-t border-slate-200 pt-6 text-center text-xs leading-5 text-slate-500">Access is managed by your RoomSync administrator.</p>
        </>}
      </div>
    </section>
  </main>
}
