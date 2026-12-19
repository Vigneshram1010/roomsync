import { createClient } from '@supabase/supabase-js'

const url = 'https://icyepztydyuoemyyivfh.supabase.co'
const key = process.env.SUPABASE_SECRET_KEY
const memberPassword = process.env.ROOMSYNC_MEMBER_PASSWORD
const adminPassword = process.env.ROOMSYNC_ADMIN_PASSWORD

if (!key?.startsWith('sb_secret_') || !memberPassword || !adminPassword ||
    memberPassword.length < 16 || adminPassword.length < 16 || memberPassword === adminPassword) {
  throw new Error('Provisioning requires a secret key and distinct member/admin passwords of at least 16 characters in .env.provision.local.')
}

const companyIds = {
  spodata: '10000000-0000-4000-8000-000000000001',
  gofloaters: '10000000-0000-4000-8000-000000000002',
  ibm: '10000000-0000-4000-8000-000000000003',
}

const users = [
  { name: 'Arjun Raman', email: 'arjun.spodata@example.com', role: 'member', companyId: companyIds.spodata },
  { name: 'Priya Menon', email: 'priya.spodata@example.com', role: 'member', companyId: companyIds.spodata },
  { name: 'Karthik Iyer', email: 'karthik.gofloaters@example.com', role: 'member', companyId: companyIds.gofloaters },
  { name: 'Ananya Rao', email: 'ananya.gofloaters@example.com', role: 'member', companyId: companyIds.gofloaters },
  { name: 'Rahul Sharma', email: 'rahul.ibm@example.com', role: 'member', companyId: companyIds.ibm },
  { name: 'Meera Krishnan', email: 'meera.ibm@example.com', role: 'member', companyId: companyIds.ibm },
  { name: 'Vikram Narayanan', email: 'admin.roomsync@example.com', role: 'admin', companyId: null },
]

const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })

async function allAuthUsers() {
  const result = []
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 })
    if (error) throw new Error(`Could not inspect existing Auth users: ${error.message}`)
    result.push(...data.users)
    if (data.users.length < 100) return result
  }
}

async function main() {
  const existingAuth = await allAuthUsers()
  const { data: existingProfiles, error: profileError } = await admin.from('profiles')
    .select('id,full_name,role,company_id')
  if (profileError) throw new Error(`Could not inspect existing profiles: ${profileError.message}`)
  const authByEmail = new Map(existingAuth.map((user) => [user.email?.toLowerCase(), user]))
  const profileById = new Map(existingProfiles.map((profile) => [profile.id, profile]))

  // Stop before mutations if any existing demo identity or profile is inconsistent.
  for (const expected of users) {
    const authUser = authByEmail.get(expected.email)
    const profile = authUser && profileById.get(authUser.id)
    if (authUser && (!profile || profile.full_name !== expected.name || profile.role !== expected.role ||
        profile.company_id !== expected.companyId || !authUser.email_confirmed_at)) {
      throw new Error(`Existing account requires manual review: ${expected.email}. No password was changed.`)
    }
  }
  if (existingAuth.some((user) => !users.some((expected) => expected.email === user.email?.toLowerCase())) ||
      existingProfiles.some((profile) => !users.some((expected) => expected.email === existingAuth.find((user) => user.id === profile.id)?.email?.toLowerCase()))) {
    throw new Error('Unexpected Auth user or application profile exists; provisioning stopped for review.')
  }

  for (const expected of users) {
    if (authByEmail.has(expected.email)) {
      console.log(`Verified existing account: ${expected.email}`)
      continue
    }
    const password = expected.role === 'admin' ? adminPassword : memberPassword
    const { data, error } = await admin.auth.admin.createUser({ email: expected.email, password, email_confirm: true })
    if (error || !data.user) throw new Error(`Auth creation failed for ${expected.email}: ${error?.message ?? 'No user returned'}`)
    const { error: insertError } = await admin.from('profiles').insert({
      id: data.user.id,
      full_name: expected.name,
      role: expected.role,
      company_id: expected.companyId,
    })
    if (insertError) {
      throw new Error(`Auth user ${expected.email} (${data.user.id}) was created, but profile insertion failed: ${insertError.message}. Stop and review; reruns will not silently repair or reset it.`)
    }
    console.log(`Created Auth user and profile: ${expected.email}`)
  }

  const finalAuth = await allAuthUsers()
  const { data: finalProfiles, error: finalError } = await admin.from('profiles')
    .select('id,full_name,role,company_id')
  if (finalError) throw new Error(`Final profile verification failed: ${finalError.message}`)
  if (finalAuth.length !== 7 || finalProfiles.length !== 7 ||
      finalProfiles.filter((profile) => profile.role === 'member').length !== 6 ||
      finalProfiles.filter((profile) => profile.role === 'admin' && profile.company_id === null).length !== 1) {
    throw new Error('Final Auth/profile counts do not match the approved seven-account fixture.')
  }
  for (const expected of users) {
    const authUser = finalAuth.find((user) => user.email?.toLowerCase() === expected.email)
    const profile = finalProfiles.find((candidate) => candidate.id === authUser?.id)
    if (!authUser?.email_confirmed_at || !profile || profile.full_name !== expected.name ||
        profile.role !== expected.role || profile.company_id !== expected.companyId) {
      throw new Error(`Final identity/profile mapping mismatch: ${expected.email}`)
    }
  }
  console.log('Verified seven Auth users and seven application profiles; six members and one admin.')
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Provisioning failed')
  process.exitCode = 1
})
