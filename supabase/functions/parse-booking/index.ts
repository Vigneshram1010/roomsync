import { handleRequest } from './handler.ts'
import { generateIntent } from './provider.ts'

const approvedUrl = 'https://icyepztydyuoemyyivfh.supabase.co'
const url = Deno.env.get('SUPABASE_URL')
const keys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}') as Record<string, string>
const publishableKey = keys.default ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')
const geminiKey = Deno.env.get('GEMINI_API_KEY')
const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite'

Deno.serve((request) => handleRequest(request, {
  authorize: async (jwt) => {
    if (url !== approvedUrl || !publishableKey) throw new Error('Function configuration unavailable')
    const headers = { apikey: publishableKey, Authorization: `Bearer ${jwt}` }
    const userResponse = await fetch(`${approvedUrl}/auth/v1/user`, {
      headers, signal: AbortSignal.timeout(8_000),
    })
    if (!userResponse.ok) return 'unauthenticated'
    const user = await userResponse.json() as { id?: string }
    if (!user.id) return 'unauthenticated'
    const profileResponse = await fetch(`${approvedUrl}/rest/v1/rpc/get_my_profile`, {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
      body: '{}', signal: AbortSignal.timeout(8_000),
    })
    if (!profileResponse.ok) return profileResponse.status === 401 ? 'unauthenticated' : 'missing_profile'
    const profiles = await profileResponse.json() as Array<{ id?: string }>
    return profiles.length === 1 && profiles[0].id === user.id ? 'ok' : 'missing_profile'
  },
  generate: (text, nowIst) => {
    if (!geminiKey) throw new Error('Gemini is not configured')
    return generateIntent(text, nowIst, geminiKey, model)
  },
}))
