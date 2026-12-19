import { describe, expect, it } from 'vitest'
import { parsePublicConfig } from '../../src/lib/config'
import { mapProfile } from '../../src/auth/profile'

const companyId = '10000000-0000-4000-8000-000000000001'

describe('public configuration', () => {
  it('accepts a hosted Supabase project URL and a publishable key', () => {
    expect(parsePublicConfig({
      VITE_SUPABASE_URL: 'https://icyepztydyuoemyyivfh.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
    }).ok).toBe(true)
    expect(parsePublicConfig({
      VITE_SUPABASE_URL: 'https://another-project.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
    }).ok).toBe(true)
    expect(parsePublicConfig({
      VITE_SUPABASE_URL: 'https://another-project.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_example',
    }).ok).toBe(false)
    expect(parsePublicConfig({
      VITE_SUPABASE_URL: 'http://another-project.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
    }).ok).toBe(false)
  })

  it('reports missing configuration without throwing', () => {
    const result = parsePublicConfig({})
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).toContain('not configured')
  })
})

describe('profile mapping', () => {
  it('maps a member company and an admin with no company', () => {
    expect(mapProfile({ id: companyId, full_name: 'Arjun Raman', role: 'member', company_id: companyId, company_name: 'Spodata Solutions' }).company?.name).toBe('Spodata Solutions')
    expect(mapProfile({ id: companyId, full_name: 'Vikram Narayanan', role: 'admin', company_id: null, company_name: null }).company).toBeNull()
  })

  it('rejects an incomplete member profile', () => {
    expect(() => mapProfile({ id: companyId, full_name: 'Arjun Raman', role: 'member', company_id: null, company_name: null })).toThrow('no company')
  })
})
