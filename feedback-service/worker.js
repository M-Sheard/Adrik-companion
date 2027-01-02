const MAX_BODY_BYTES = 12_000
const MAX_DESCRIPTION = 5_000
const MAX_STEPS = 5_000
const ALLOWED_HEADERS = 'content-type, apikey, authorization'

function json(data, status = 200, origin = '*') {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': ALLOWED_HEADERS,
      'vary': 'Origin',
    },
  })
}

async function hashIp(ip, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(ip))
  return [...new Uint8Array(signature)].map((value) => value.toString(16).padStart(2, '0')).join('')
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? ''
    const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((item) => item.trim()).filter(Boolean)
    if (request.method === 'OPTIONS') {
      if (!allowed.includes(origin)) return new Response(null, { status: 403 })
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': origin,
          'access-control-allow-methods': 'POST, OPTIONS',
          'access-control-allow-headers': ALLOWED_HEADERS,
          'access-control-max-age': '86400',
          vary: 'Origin',
        },
      })
    }
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
    if (!allowed.includes(origin)) return json({ error: 'Origin not allowed' }, 403)
    if (!env.IP_HASH_SECRET || !env.FEEDBACK_DB) {
      return json({ error: 'Feedback service is unavailable.' }, 503, origin)
    }
    if (!request.headers.get('content-type')?.includes('application/json')) {
      return json({ error: 'Expected JSON' }, 415, origin)
    }

    const declaredLength = Number(request.headers.get('content-length') ?? 0)
    if (declaredLength > MAX_BODY_BYTES) return json({ error: 'Report is too large' }, 413, origin)
    const raw = await request.text()
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json({ error: 'Report is too large' }, 413, origin)

    let body
    try { body = JSON.parse(raw) } catch { return json({ error: 'Invalid JSON' }, 400, origin) }
    if (typeof body.website === 'string' && body.website.trim()) return json({ received: true }, 202, origin)
    const type = body.type === 'suggestion' ? 'suggestion' : body.type === 'bug' ? 'bug' : null
    const description = typeof body.description === 'string' ? body.description.trim() : ''
    const steps = typeof body.steps === 'string' ? body.steps.trim() : ''
    const email = typeof body.email === 'string' ? body.email.trim() : ''
    if (!type || description.length < 10 || description.length > MAX_DESCRIPTION || steps.length > MAX_STEPS) {
      return json({ error: 'Please provide a description between 10 and 5,000 characters.' }, 400, origin)
    }
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return json({ error: 'Please enter a valid email address or leave it blank.' }, 400, origin)
    }

    const ip = request.headers.get('CF-Connecting-IP')
      ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      ?? 'unknown'
    const ipHash = await hashIp(ip, env.IP_HASH_SECRET)
    const day = new Date().toISOString().slice(0, 10)
    const rate = await env.FEEDBACK_DB.prepare(
      'INSERT INTO rate_limits (ip_hash, day, submissions) VALUES (?, ?, 1) ON CONFLICT(ip_hash, day) DO UPDATE SET submissions = submissions + 1 RETURNING submissions',
    ).bind(ipHash, day).first()
    if (!rate || rate.submissions > 5) return json({ error: 'Daily report limit reached. Please try again tomorrow.' }, 429, origin)

    const id = crypto.randomUUID()
    const createdAt = new Date().toISOString()
    const platform = typeof body.platform === 'string' ? body.platform.slice(0, 30) : 'unknown'
    const appVersion = typeof body.appVersion === 'string' ? body.appVersion.slice(0, 30) : 'unknown'
    const userAgent = typeof body.userAgent === 'string' ? body.userAgent.slice(0, 300) : ''
    await env.FEEDBACK_DB.prepare(
      'INSERT INTO feedback (id, type, description, steps, contact_email, platform, app_version, user_agent, created_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(id, type, description, steps, email, platform, appVersion, userAgent, createdAt, 'received').run()

    if (env.RESEND_API_KEY && env.FEEDBACK_NOTIFY_EMAIL) {
      const subject = `Adrik Companion ${type}: ${id.slice(0, 8)}`
      const message = [
        `Reference: ${id}`,
        `Type: ${type}`,
        `Platform: ${platform}`,
        `App version: ${appVersion}`,
        `Contact: ${email || 'Not provided'}`,
        '',
        'Description:',
        description,
        '',
        'Steps / additional details:',
        steps || 'Not provided',
        '',
        `User agent: ${userAgent || 'Not provided'}`,
      ].join('\n')
      try {
        const notification = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
          body: JSON.stringify({
            from: env.FEEDBACK_FROM_EMAIL,
            to: [env.FEEDBACK_NOTIFY_EMAIL],
            subject,
            text: message,
          }),
        })
        if (!notification.ok) console.warn('Feedback email notification failed; report remains stored.')
      } catch {
        console.warn('Feedback email notification failed; report remains stored.')
      }
    }

    return json({ received: true, reference: id }, 201, origin)
  },
}
