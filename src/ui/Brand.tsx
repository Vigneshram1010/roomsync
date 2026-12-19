import { PanelsTopLeft } from 'lucide-react'

export function Brand({ compact = false }: { compact?: boolean }) {
  return <div className="flex items-center gap-3" aria-label="RoomSync">
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-700 text-white shadow-sm shadow-indigo-900/15">
      <PanelsTopLeft size={22} strokeWidth={2.15} aria-hidden="true" />
    </span>
    {!compact && <span className="text-xl font-bold tracking-tight text-slate-900">Room<span className="text-indigo-700">Sync</span></span>}
  </div>
}
