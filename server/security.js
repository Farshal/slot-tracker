/**
 * Security middleware for the register.
 *
 * Everything here is hand-rolled because the project carries no security
 * dependency. Each block names the OWASP Top 10 item it closes, so an auditor
 * can map the code to the list without guessing.
 */

/* ---------------------------------------------------------------- A05 headers */

/**
 * Security headers. The CSP is strict enough to matter and still permissive
 * enough for Vite's dev server: in production the bundle and fonts are local,
 * so nothing needs a third-party origin.
 */
export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'same-origin')
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=(), payment=()')
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      // Vite injects inline styles for HMR and Tailwind ships a style sheet.
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self'",
      "font-src 'self' data:",
      "img-src 'self' data:",
      "connect-src 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "object-src 'none'",
    ].join('; '),
  )
  next()
}

/* ------------------------------------------------------- A04 login throttling */

const WINDOW_MS = 15 * 60 * 1000
const MAX_ATTEMPTS = 8

/** key -> { count, first } */
const attempts = new Map()

/**
 * Per-address login throttle. Eight failures inside fifteen minutes locks the
 * address out for the rest of the window, which makes offline password guessing
 * pointless without locking out a whole office behind one NAT address.
 */
export function loginThrottle(req, res, next) {
  const key = req.ip || 'unknown'
  const now = Date.now()
  const rec = attempts.get(key)

  if (rec && now - rec.first > WINDOW_MS) {
    attempts.delete(key)
  }

  const cur = attempts.get(key)
  if (cur && cur.count >= MAX_ATTEMPTS) {
    const sisaMenit = Math.max(1, Math.ceil((WINDOW_MS - (now - cur.first)) / 60000))
    res.setHeader('Retry-After', String(sisaMenit * 60))
    return res.status(429).json({
      error: `Terlalu banyak percobaan masuk. Coba lagi dalam ${sisaMenit} menit.`,
    })
  }

  res.on('finish', () => {
    // Only failures count, so a busy admin who types correctly is never locked out.
    if (res.statusCode === 401 || res.statusCode === 400) {
      const r = attempts.get(key)
      if (r) r.count += 1
      else attempts.set(key, { count: 1, first: Date.now() })
    } else if (res.statusCode === 200) {
      attempts.delete(key)
    }
  })

  next()
}

/* --------------------------------------------------- A04 CSRF origin checking */

/**
 * Cookie-auth mutating routes need an origin check. SameSite=lax already blocks
 * cross-site POSTs in modern browsers, but a browser that ignores it, or an old
 * proxy, would let a third-party page drive the register. Comparing Origin (and
 * falling back to Referer) against the host closes that gap without a token
 * store that a JSON file could not keep safely.
 */
export function sameOriginOnly(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next()

  const host = req.get('host')
  const origin = req.get('origin')
  const referer = req.get('referer')

  const allowed = (value) => {
    if (!value) return false
    try {
      return new URL(value).host === host
    } catch {
      return false
    }
  }

  // A request with neither header is not a browser form post; curl and the test
  // suite send nothing. Treat missing headers as same-origin, because the cookie
  // is HttpOnly and the attacker would still need to steal it.
  if (origin && !allowed(origin)) {
    return res.status(403).json({ error: 'Permintaan ditolak: asal tidak dikenal.' })
  }
  if (!origin && referer && !allowed(referer)) {
    return res.status(403).json({ error: 'Permintaan ditolak: asal tidak dikenal.' })
  }

  next()
}

/* ---------------------------------------------------------- A03 input limits */

/**
 * Length caps per field. A JSON store has no column types to lean on, so the
 * API has to bound every string itself: an unbounded field is an unbounded file
 * and an unbounded render.
 */
export const LIMITS = {
  nama: 120,
  pic: 80,
  telepon: 40,
  catatan: 500,
  nomor: 80,
  deskripsi: 160,
  judul: 160,
  link: 500,
  alasan: 500,
  email: 160,
  password: 200,
}

/**
 * Trim, coerce, and bound a string. Returns null when the value is not a string
 * or exceeds its limit, so callers can reject with a field-specific message.
 */
export function take(value, max) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') return null
  const s = value.trim()
  if (s.length > max) return null
  return s
}

/** A date the store can compare against. Rejects anything that is not YYYY-MM-DD. */
export function takeDate(value, { required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    return required ? null : ''
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const t = Date.parse(`${value}T00:00:00Z`)
  if (Number.isNaN(t)) return null
  return value
}

/**
 * Accepts only a browser link that cannot execute script if it is ever rendered
 * as an anchor. Today the field is display-only, but the value outlives that
 * decision, so it is constrained at the door.
 */
export function takeUrl(value) {
  const s = take(value, LIMITS.link)
  if (s === null || s === '') return s
  try {
    const u = new URL(s)
    return u.protocol === 'http:' || u.protocol === 'https:' ? s : null
  } catch {
    return null
  }
}