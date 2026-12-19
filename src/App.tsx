import { getPublicConfig } from './lib/config'

function App() {
  const config = getPublicConfig()
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-slate-100">
      <div className="w-full max-w-xl space-y-5">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">RoomSync</p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Meeting rooms, made simple.</h1>
        <p className="text-lg leading-relaxed text-slate-300">
          Project foundation is ready. Booking, sign-in, and the live schedule will arrive in later phases.
        </p>
        {!config.ok && <p role="alert" className="text-sm text-amber-300">{config.message}</p>}
      </div>
    </main>
  )
}

export default App
