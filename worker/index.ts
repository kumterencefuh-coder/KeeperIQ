import { neon } from '@neondatabase/serverless'

/**
 * KeeperIQ API (Cloudflare Worker).
 * - Static site is served from the ASSETS binding (SPA fallback).
 * - /api/* powers the Scouting Network, backed by Neon Postgres (see db/schema.sql).
 * Video analysis runs entirely in the browser; videos are never sent here.
 */
export interface Env {
  ASSETS: Fetcher
  DATABASE_URL?: string
  ALLOWED_ORIGIN?: string
}

const AGE_GROUPS = ['U12', 'U15', 'U17', 'U20', 'Senior']
const CATEGORIES = ['reflexes', 'diving', 'positioning', 'agility', 'recovery', 'handling', 'distribution']

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  })
const bad = (error: string, status = 400) => json({ error }, status)

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
const clampScore = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : null)

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  if (Number(req.headers.get('content-length') ?? 0) > 20_000) return null
  try {
    const body = await req.json()
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

async function handleApi(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.replace(/^\/api/, '')
  if (path === '/health') return json({ ok: true, service: 'keeperiq', db: Boolean(env.DATABASE_URL) })
  if (!env.DATABASE_URL) return bad('The scouting network is not configured yet.', 503)

  // Same-origin protection for browser writes.
  if (req.method !== 'GET') {
    const origin = req.headers.get('origin')
    const allowed = env.ALLOWED_ORIGIN ?? url.origin
    if (origin && origin !== allowed && origin !== url.origin) return bad('Forbidden origin', 403)
  }

  const sql = neon(env.DATABASE_URL)

  if (path === '/waitlist' && req.method === 'POST') {
    const b = await readJson(req)
    if (!b) return bad('Invalid request body')
    const email = str(b.email, 160).toLowerCase()
    const name = str(b.name, 120)
    const organisation = str(b.organisation, 160)
    if (!name || !organisation || !isEmail(email)) return bad('Name, organisation and a valid email are required')
    const role = ['scout', 'academy', 'coach', 'other'].includes(str(b.role)) ? str(b.role) : 'other'
    await sql`insert into scout_requests (name, email, organisation, role, country, message)
              values (${name}, ${email}, ${organisation}, ${role}, ${str(b.country, 80)}, ${str(b.message, 1000)})`
    return json({ ok: true }, 201)
  }

  if (path === '/profiles' && req.method === 'POST') {
    const b = await readJson(req)
    if (!b) return bad('Invalid request body')
    const name = str(b.name, 120)
    const email = str(b.email, 160).toLowerCase()
    const ageGroup = str(b.ageGroup, 10)
    if (!name) return bad('Name is required')
    if (!isEmail(email)) return bad('Add a valid email to your profile so verified scouts can reach you through KeeperIQ')
    if (!AGE_GROUPS.includes(ageGroup)) return bad('Invalid age group')
    if (['U12', 'U15', 'U17'].includes(ageGroup) && b.guardianConsent !== true) return bad('Parent or guardian consent is required for players under 18')
    const cats = (b.categories && typeof b.categories === 'object' ? b.categories : {}) as Record<string, unknown>
    const categories = Object.fromEntries(CATEGORIES.map((c) => [c, clampScore(cats[c])]))
    const kgr = clampScore(b.kgr)
    const rows = await sql`
      insert into goalkeepers (email, name, date_of_birth, country, city, club, height_cm, dominant_hand, preferred_foot, bio, phone,
                               age_group, kgr, classification, confidence, categories, assessed_at, guardian_consent, status)
      values (${email}, ${name}, ${str(b.dateOfBirth, 10) || null}, ${str(b.country, 80)}, ${str(b.city, 80)}, ${str(b.club, 120)},
              ${typeof b.heightCm === 'number' ? Math.round(b.heightCm) : null}, ${str(b.dominantHand, 10)}, ${str(b.preferredFoot, 10)},
              ${str(b.bio, 1000)}, ${str(b.phone, 40)}, ${ageGroup}, ${kgr}, ${str(b.classification, 60)}, ${str(b.confidence, 10)},
              ${JSON.stringify(categories)}, ${typeof b.assessedAt === 'number' ? new Date(b.assessedAt).toISOString() : null},
              ${b.guardianConsent === true}, 'pending')
      on conflict (email) do update set
        name = excluded.name, date_of_birth = excluded.date_of_birth, country = excluded.country, city = excluded.city,
        club = excluded.club, height_cm = excluded.height_cm, dominant_hand = excluded.dominant_hand,
        preferred_foot = excluded.preferred_foot, bio = excluded.bio, phone = excluded.phone, age_group = excluded.age_group,
        kgr = excluded.kgr, classification = excluded.classification, confidence = excluded.confidence,
        categories = excluded.categories, assessed_at = excluded.assessed_at, guardian_consent = excluded.guardian_consent,
        status = 'pending', updated_at = now()
      returning id`
    return json({ ok: true, id: rows[0]?.id, status: 'pending' }, 201)
  }

  // ---- Verified scouts only (API key issued after manual verification) ----
  if (path.startsWith('/scout/')) {
    const key = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    if (!key) return bad('Scout API key required', 401)
    const scout = await sql`select id from scouts where key_hash = ${await sha256(key)} and verified = true limit 1`
    if (!scout.length) return bad('Invalid or unverified scout key', 401)
    const scoutId = scout[0].id as string

    if (path === '/scout/goalkeepers' && req.method === 'GET') {
      const age = url.searchParams.get('ageGroup')
      const country = url.searchParams.get('country')
      const minKgr = Number(url.searchParams.get('minKgr') ?? 0) || 0
      const rows = await sql`
        select id, name, age_group, country, city, club, height_cm, dominant_hand, preferred_foot, bio,
               kgr, classification, confidence, categories, assessed_at
        from goalkeepers
        where status = 'approved'
          and (${age}::text is null or age_group = ${age})
          and (${country}::text is null or lower(country) = lower(${country}))
          and coalesce(kgr, 0) >= ${minKgr}
        order by kgr desc nulls last
        limit 100`
      return json({ goalkeepers: rows })
    }

    if (path === '/scout/contact' && req.method === 'POST') {
      const b = await readJson(req)
      const gkId = str(b?.goalkeeperId, 64)
      const message = str(b?.message, 2000)
      if (!gkId || message.length < 20) return bad('goalkeeperId and a message (20+ characters) are required')
      await sql`insert into contact_requests (scout_id, goalkeeper_id, message) values (${scoutId}, ${gkId}, ${message})`
      return json({ ok: true, status: 'queued for moderation' }, 201)
    }
  }

  return bad('Not found', 404)
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(req, env, url)
      } catch (e) {
        console.error(e)
        return bad('Server error', 500)
      }
    }
    return env.ASSETS.fetch(req)
  },
} satisfies ExportedHandler<Env>
