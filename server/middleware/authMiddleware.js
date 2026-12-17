import jwt from 'jsonwebtoken'
import { createHttpError } from '../utils/httpError.js'

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw createHttpError(500, 'JWT_CONFIG_ERROR', 'JWT secret is not configured')
  }

  return process.env.JWT_SECRET
}

export function authenticate(req, res, next) {
  const authHeader = req.get('authorization')

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(createHttpError(401, 'AUTH_REQUIRED', 'Authentication token is required'))
    return
  }

  const token = authHeader.slice(7).trim()

  if (!token) {
    next(createHttpError(401, 'AUTH_REQUIRED', 'Authentication token is required'))
    return
  }

  try {
    const payload = jwt.verify(token, getJwtSecret())

    if (!payload.sub || !payload.role) {
      throw createHttpError(401, 'INVALID_TOKEN', 'Authentication token is invalid')
    }

    req.user = {
      id: Number(payload.sub),
      role: payload.role,
    }
    next()
  } catch (error) {
    if (error.code === 'INVALID_TOKEN') {
      next(error)
      return
    }

    if (error.name === 'TokenExpiredError') {
      next(createHttpError(401, 'TOKEN_EXPIRED', 'Authentication token has expired'))
      return
    }

    if (error.name === 'JsonWebTokenError') {
      next(createHttpError(401, 'INVALID_TOKEN', 'Authentication token is invalid'))
      return
    }

    next(error)
  }
}
