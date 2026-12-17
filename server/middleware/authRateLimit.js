import { ipKeyGenerator, rateLimit } from 'express-rate-limit'

function rateLimitHandler(req, res, _next, options) {
  const resetTime = req.rateLimit?.resetTime
  const retryAfter = resetTime
    ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
    : Math.ceil(options.windowMs / 1000)

  res.setHeader('Retry-After', String(retryAfter))
  res.status(429).json({
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many attempts. Please try again later.',
      details: [],
    },
  })
}

function createLimiter({ limit, windowMs, keyGenerator }) {
  return rateLimit({
    limit,
    windowMs,
    keyGenerator,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: rateLimitHandler,
  })
}

export function createLoginRateLimiter({
  limit = 10,
  windowMs = 15 * 60 * 1000,
} = {}) {
  return createLimiter({
    limit,
    windowMs,
    keyGenerator(req) {
      const email = typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : 'unknown'
      return `${ipKeyGenerator(req.ip)}:${email}`
    },
  })
}

export function createRegistrationRateLimiter({
  limit = 5,
  windowMs = 60 * 60 * 1000,
} = {}) {
  return createLimiter({
    limit,
    windowMs,
  })
}
