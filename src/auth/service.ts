import type { Session, SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../lib/database.types'
import { mapProfile } from './profile'
import type { AuthErrorKind, AuthenticationState } from './types'

function classifyError(message: string): AuthErrorKind {
  if (/invalid login credentials/i.test(message)) return 'invalid_credentials'
  if (/session|jwt|refresh token/i.test(message)) return 'expired_session'
  if (/fetch|network|timeout/i.test(message)) return 'network'
  return 'unknown'
}

export class AuthService {
  private readonly client: SupabaseClient<Database>
  private state: AuthenticationState = { status: 'loading' }
  private listeners = new Set<() => void>()
  private unsubscribeAuth: (() => void) | null = null
  private generation = 0
  private subscriptionEpoch = 0
  private intent = 0
  private sessionUserId: string | null = null
  private profileLoad: Promise<void> | null = null

  constructor(client: SupabaseClient<Database>) {
    this.client = client
  }

  getSnapshot = (): AuthenticationState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    if (this.listeners.size === 1) this.start()
    return () => {
      this.listeners.delete(listener)
      if (this.listeners.size === 0) this.stop()
    }
  }

  private publish(state: AuthenticationState): void {
    this.state = state
    for (const listener of this.listeners) listener()
  }

  private invalidate(): void {
    ++this.generation
    this.sessionUserId = null
    this.profileLoad = null
  }

  private start(): void {
    const epoch = ++this.subscriptionEpoch
    const { data } = this.client.auth.onAuthStateChange((event, session) => {
      if (epoch !== this.subscriptionEpoch) return
      if (event === 'SIGNED_OUT' || !session) {
        if (event === 'SIGNED_OUT') ++this.intent
        this.invalidate()
        this.publish({ status: 'unauthenticated' })
        return
      }
      // This method schedules the RPC in a later task; the callback never calls the SDK.
      void this.acceptSession(session)
    })
    this.unsubscribeAuth = () => data.subscription.unsubscribe()
  }

  private stop(): void {
    ++this.subscriptionEpoch
    ++this.intent
    this.invalidate()
    this.unsubscribeAuth?.()
    this.unsubscribeAuth = null
    this.state = { status: 'loading' }
  }

  private acceptSession(session: Session): Promise<void> {
    const id = session.user.id
    if (this.sessionUserId === id) {
      if (this.state.status === 'authenticated') {
        if (this.state.user.email !== (session.user.email ?? '')) {
          this.publish({ status: 'authenticated', user: { ...this.state.user, email: session.user.email ?? '' } })
        }
        return Promise.resolve()
      }
      if (this.profileLoad) return this.profileLoad
    }
    this.invalidate()
    this.sessionUserId = id
    const current = this.generation
    this.publish({ status: 'loading' })
    // A microtask may still run inside the Auth callback's lock. A timer runs after it.
    const load = new Promise<void>((resolve) => {
      setTimeout(() => {
        if (current !== this.generation) { resolve(); return }
        void this.loadProfile(session, current).finally(resolve)
      }, 0)
    })
    this.profileLoad = load
    void load.finally(() => {
      if (this.profileLoad === load) this.profileLoad = null
    })
    return load
  }

  private async loadProfile(session: Session, current: number): Promise<void> {
    try {
      const result = await this.client.rpc('get_my_profile')
      if (current !== this.generation) return
      if (result.error) {
        this.publish({ status: 'unauthenticated', error: result.error.code === 'P0002' ? 'missing_profile' : classifyError(result.error.message) })
        return
      }
      const profile = mapProfile(result.data?.[0])
      if (profile.id !== session.user.id) throw new Error('Profile identity mismatch')
      this.publish({ status: 'authenticated', user: {
        authId: session.user.id,
        email: session.user.email ?? '',
        profile,
      } })
    } catch (error) {
      if (current !== this.generation) return
      this.publish({ status: 'unauthenticated', error: error instanceof Error && /Profile|profile/.test(error.message) ? 'missing_profile' : 'network' })
    }
  }

  // Resolves after the profile transition (or a newer intent supersedes it).
  async signIn(email: string, password: string): Promise<AuthenticationState> {
    const intent = ++this.intent
    this.invalidate()
    this.publish({ status: 'loading' })
    try {
      const result = await this.client.auth.signInWithPassword({ email, password })
      if (intent !== this.intent) return this.state
      if (result.error) {
        this.invalidate()
        this.publish({ status: 'unauthenticated', error: classifyError(result.error.message) })
      } else if (result.data.session) {
        await this.acceptSession(result.data.session)
      } else {
        this.publish({ status: 'unauthenticated', error: 'unknown' })
      }
    } catch {
      if (intent === this.intent) {
        this.invalidate()
        this.publish({ status: 'unauthenticated', error: 'network' })
      }
    }
    return this.state
  }

  async signOut(): Promise<void> {
    ++this.intent
    this.invalidate()
    this.publish({ status: 'unauthenticated' })
    const current = this.generation
    try {
      const { error } = await this.client.auth.signOut()
      if (error && current === this.generation) this.publish({ status: 'unauthenticated', error: classifyError(error.message) })
    } catch {
      if (current === this.generation) this.publish({ status: 'unauthenticated', error: 'network' })
    }
  }
}
