import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { getPublicConfig, type ConfigResult } from './config'

let client: SupabaseClient<Database> | null = null

export function getSupabaseClient():
  | { ok: true; client: SupabaseClient<Database> }
  | Extract<ConfigResult, { ok: false }> {
  const config = getPublicConfig()
  if (!config.ok) return config
  if (!client) {
    client = createClient<Database>(config.value.url, config.value.publishableKey)
  }
  return { ok: true, client }
}
