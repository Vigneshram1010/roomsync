import { z } from 'zod'

const schema = z.object({
  VITE_SUPABASE_URL: z.string().url().regex(/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().regex(/^sb_publishable_[A-Za-z0-9_-]+$/),
})

export type PublicConfig = {
  url: string
  publishableKey: string
}

export type ConfigResult =
  | { ok: true; value: PublicConfig }
  | { ok: false; message: string }

export function parsePublicConfig(input: Record<string, unknown>): ConfigResult {
  const result = schema.safeParse(input)
  if (!result.success) {
    return { ok: false, message: 'RoomSync is not configured. Set a Supabase project URL and publishable key in .env.local.' }
  }
  return {
    ok: true,
    value: {
      url: result.data.VITE_SUPABASE_URL,
      publishableKey: result.data.VITE_SUPABASE_PUBLISHABLE_KEY,
    },
  }
}

export function getPublicConfig(): ConfigResult {
  return parsePublicConfig(import.meta.env)
}
