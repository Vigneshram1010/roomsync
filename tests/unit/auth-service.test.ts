import type { AuthChangeEvent, Session, SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { AuthService } from '../../src/auth/service'
import type { Database } from '../../src/lib/database.types'

const id = '30000000-0000-4000-8000-000000000001'
const secondId = '30000000-0000-4000-8000-000000000002'
const companyId = '10000000-0000-4000-8000-000000000001'
const session = (userId = id) => ({ user: { id: userId, email: userId === id ? 'arjun.spodata@example.com' : 'priya.spodata@example.com' } }) as Session
const profile = (userId = id) => ({ id: userId, full_name: userId === id ? 'Arjun Raman' : 'Priya Menon', role: 'member', company_id: companyId, company_name: 'Spodata Solutions' })
const success = (userId = id) => ({ data: [profile(userId)], error: null })

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

function fakeClient() {
  let callback: ((event: AuthChangeEvent, session: Session | null) => void) | null = null
  const unsubscribe = vi.fn()
  const auth = {
    signInWithPassword: vi.fn().mockResolvedValue({ data: { session: session() }, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    onAuthStateChange: vi.fn((handler: typeof callback) => {
      callback = handler
      return { data: { subscription: { unsubscribe } } }
    }),
  }
  const rpc = vi.fn().mockResolvedValue(success())
  const emit = (event: AuthChangeEvent, value: Session | null) => callback?.(event, value)
  const service = new AuthService({ auth, rpc } as unknown as SupabaseClient<Database>)
  const states: string[] = []
  const cleanup = service.subscribe(() => { states.push(service.getSnapshot().status) })
  return { service, auth, rpc, emit, states, cleanup, unsubscribe }
}

describe('AuthService lifecycle', () => {
  it('restores the initial session through the Auth subscription', async () => {
    const f = fakeClient()
    f.emit('INITIAL_SESSION', session())
    await vi.waitFor(() => expect(f.service.getSnapshot().status).toBe('authenticated'))
    expect(f.service.getSnapshot()).toMatchObject({ user: { authId: id } })
    f.cleanup()
  })

  it('resolves sign-in after an early SIGNED_IN event and one profile load', async () => {
    const f = fakeClient()
    f.auth.signInWithPassword.mockImplementation(async () => {
      f.emit('SIGNED_IN', session())
      return { data: { session: session() }, error: null }
    })
    expect(await f.service.signIn('arjun.spodata@example.com', 'demo')).toMatchObject({ status: 'authenticated', user: { authId: id } })
    expect(f.rpc).toHaveBeenCalledOnce()
    f.cleanup()
  })

  it('deduplicates notifications and keeps authenticated state during token refresh', async () => {
    const f = fakeClient()
    await f.service.signIn('arjun.spodata@example.com', 'demo')
    f.states.length = 0
    f.emit('SIGNED_IN', session())
    f.emit('SIGNED_IN', session())
    f.emit('TOKEN_REFRESHED', session())
    f.emit('USER_UPDATED', session())
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(f.states).toEqual([])
    expect(f.rpc).toHaveBeenCalledOnce()
    f.cleanup()
  })

  it('does not restore a profile after sign-out while the RPC is pending', async () => {
    const f = fakeClient()
    const pending = deferred<ReturnType<typeof success>>()
    f.rpc.mockReturnValue(pending.promise)
    f.emit('SIGNED_IN', session())
    await vi.waitFor(() => expect(f.rpc).toHaveBeenCalledOnce())
    await f.service.signOut()
    pending.resolve(success())
    await vi.waitFor(() => expect(f.service.getSnapshot()).toEqual({ status: 'unauthenticated' }))
    f.cleanup()
  })

  it('prevents an old account response from replacing a newer account', async () => {
    const f = fakeClient()
    const pending = deferred<ReturnType<typeof success>>()
    f.rpc.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(success(secondId))
    f.emit('SIGNED_IN', session())
    await vi.waitFor(() => expect(f.rpc).toHaveBeenCalledOnce())
    f.emit('SIGNED_IN', session(secondId))
    await vi.waitFor(() => expect(f.service.getSnapshot()).toMatchObject({ user: { authId: secondId } }))
    pending.resolve(success())
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(f.service.getSnapshot()).toMatchObject({ user: { authId: secondId } })
    f.cleanup()
  })

  it('ignores a stale sign-out error after a newer sign-in', async () => {
    const f = fakeClient()
    const pending = deferred<{ error: { message: string } }>()
    f.auth.signOut.mockReturnValue(pending.promise)
    const signOut = f.service.signOut()
    f.emit('SIGNED_IN', session())
    await vi.waitFor(() => expect(f.service.getSnapshot().status).toBe('authenticated'))
    pending.resolve({ error: { message: 'network unavailable' } })
    await signOut
    expect(f.service.getSnapshot().status).toBe('authenticated')
    f.cleanup()
  })

  it('does not revive a sign-in superseded by SIGNED_OUT', async () => {
    const f = fakeClient()
    const pending = deferred<{ data: { session: Session }; error: null }>()
    f.auth.signInWithPassword.mockReturnValue(pending.promise)
    const signIn = f.service.signIn('arjun.spodata@example.com', 'demo')
    f.emit('SIGNED_OUT', null)
    pending.resolve({ data: { session: session() }, error: null })
    expect(await signIn).toEqual({ status: 'unauthenticated' })
    expect(f.rpc).not.toHaveBeenCalled()
    f.cleanup()
  })

  it('invalidates deferred work and old callbacks on subscription cleanup', async () => {
    const f = fakeClient()
    f.emit('SIGNED_IN', session())
    f.cleanup()
    f.emit('SIGNED_IN', session())
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(f.rpc).not.toHaveBeenCalled()
    expect(f.unsubscribe).toHaveBeenCalledOnce()
    expect(f.service.getSnapshot().status).toBe('loading')
  })

  it('rejects a missing profile', async () => {
    const f = fakeClient()
    f.rpc.mockResolvedValue({ data: null, error: { code: 'P0002', message: 'Application profile missing' } })
    expect(await f.service.signIn('arjun.spodata@example.com', 'demo')).toEqual({ status: 'unauthenticated', error: 'missing_profile' })
    f.cleanup()
  })

  it('classifies invalid credentials', async () => {
    const f = fakeClient()
    f.auth.signInWithPassword.mockResolvedValue({ data: { session: null }, error: { message: 'Invalid login credentials' } })
    expect(await f.service.signIn('wrong@example.com', 'wrong')).toEqual({ status: 'unauthenticated', error: 'invalid_credentials' })
    f.cleanup()
  })

  it('handles transient sign-in and profile network failures', async () => {
    const f = fakeClient()
    f.auth.signInWithPassword.mockRejectedValueOnce(new Error('network unavailable'))
    expect(await f.service.signIn('arjun.spodata@example.com', 'demo')).toEqual({ status: 'unauthenticated', error: 'network' })
    f.rpc.mockRejectedValueOnce(new Error('network unavailable'))
    expect(await f.service.signIn('arjun.spodata@example.com', 'demo')).toEqual({ status: 'unauthenticated', error: 'network' })
    f.cleanup()
  })
})
