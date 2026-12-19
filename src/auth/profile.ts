import { z } from 'zod'
import type { ApplicationProfile } from './types'

const rowSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().min(1),
  role: z.enum(['member', 'admin']),
  company_id: z.string().uuid().nullable(),
  company_name: z.string().min(1).nullable(),
})

export function mapProfile(input: unknown): ApplicationProfile {
  const row = rowSchema.parse(input)
  if (row.role === 'member' && (!row.company_id || !row.company_name)) {
    throw new Error('Member profile has no company')
  }
  if (row.role === 'admin' && (row.company_id === null) !== (row.company_name === null)) {
    throw new Error('Admin company association is incomplete')
  }
  return {
    id: row.id,
    fullName: row.full_name,
    role: row.role,
    company: row.company_id && row.company_name ? { id: row.company_id, name: row.company_name } : null,
  }
}
