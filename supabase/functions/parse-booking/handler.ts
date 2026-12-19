import { centreNow, GeminiFailure } from './provider.ts'

export type Intent = {
  status: 'ready' | 'needs_clarification' | 'unsupported'
  title: string | null
  attendee_count: number | null
  date: string | null
  start_time: string | null
  duration_minutes: number | null
  preferred_room_name: string | null
  missing_fields: string[]
  clarification_message: string | null
}

export type HandlerDependencies = {
  authorize: (jwt: string) => Promise<'ok' | 'unauthenticated' | 'missing_profile'>
  generate: (text: string, nowIst: string) => Promise<unknown>
  now?: () => Date
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: cors })
}

export function parseIntent(value: unknown): Intent | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const row = value as Record<string, unknown>
  if (typeof row.start_time === 'string' && /^\d{2}:\d{2}:00$/.test(row.start_time)) {
    row.start_time = row.start_time.slice(0, 5)
  }
  const fields = ['status', 'title', 'attendee_count', 'date', 'start_time',
    'duration_minutes', 'preferred_room_name', 'missing_fields', 'clarification_message']
  if (Object.keys(row).length !== fields.length || fields.some((field) => !(field in row))) return null
  const nullableString = (field: string, max: number) =>
    row[field] === null || (typeof row[field] === 'string' && (row[field] as string).length <= max)
  if (!['ready', 'needs_clarification', 'unsupported'].includes(String(row.status)) ||
      !nullableString('title', 120) || !nullableString('date', 10) ||
      !nullableString('start_time', 5) || !nullableString('preferred_room_name', 80) ||
      !nullableString('clarification_message', 240) ||
      !(row.attendee_count === null || (Number.isInteger(row.attendee_count) && Number.isFinite(row.attendee_count))) ||
      !(row.duration_minutes === null || (Number.isInteger(row.duration_minutes) && Number.isFinite(row.duration_minutes))) ||
      !Array.isArray(row.missing_fields) || row.missing_fields.length > 5 ||
      row.missing_fields.some((field: unknown) => typeof field !== 'string' ||
        !['date', 'start_time', 'attendee_count', 'duration_minutes', 'preferred_room_name'].includes(field))) {
    return null
  }
  return row as Intent
}

export async function handleRequest(request: Request, dependencies: HandlerDependencies): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (request.method !== 'POST') return json(405, { code: 'method_not_allowed' })
  const bearer = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(
    request.headers.get('Authorization') ?? '',
  )
  if (!bearer) return json(401, { code: 'authentication' })
  let authorization: Awaited<ReturnType<HandlerDependencies['authorize']>>
  try {
    authorization = await dependencies.authorize(bearer[1])
  } catch {
    return json(503, { code: 'authentication_unavailable' })
  }
  if (authorization === 'unauthenticated') return json(401, { code: 'authentication' })
  if (authorization === 'missing_profile') return json(403, { code: 'missing_profile' })
  if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json') {
    return json(415, { code: 'invalid_request' })
  }
  if (Number(request.headers.get('Content-Length') ?? 0) > 2048) {
    return json(413, { code: 'invalid_request' })
  }
  let input: unknown
  try {
    const raw = await request.text()
    if (raw.length > 2048) return json(413, { code: 'invalid_request' })
    input = JSON.parse(raw)
  } catch {
    return json(400, { code: 'invalid_request' })
  }
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).length !== 1 || typeof (input as { text?: unknown }).text !== 'string' ||
      (input as { text: string }).text.trim().length < 1 ||
      (input as { text: string }).text.trim().length > 500) {
    return json(400, { code: 'invalid_request' })
  }
  try {
    const generated = await dependencies.generate((input as { text: string }).text.trim(),
      centreNow(dependencies.now?.() ?? new Date()))
    const intent = parseIntent(generated)
    if (!intent) return json(502, { code: 'invalid_response' })
    return json(200, { intent })
  } catch (error) {
    const kind = error instanceof GeminiFailure ? error.kind : 'provider_failure'
    const status = kind === 'quota' ? 429 : kind === 'timeout' ? 504 : 502
    return json(status, { code: kind })
  }
}
