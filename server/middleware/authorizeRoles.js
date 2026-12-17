import { createHttpError } from '../utils/httpError.js'

export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      next(createHttpError(403, 'FORBIDDEN', 'You do not have permission to access this resource'))
      return
    }

    next()
  }
}
