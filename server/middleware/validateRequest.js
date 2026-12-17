import { validationResult } from 'express-validator'
import { createHttpError } from '../utils/httpError.js'

export function validateRequest(req, res, next) {
  const errors = validationResult(req)

  if (errors.isEmpty()) {
    next()
    return
  }

  const details = errors.array().map(({ path, msg }) => ({
    field: path,
    message: msg,
  }))

  next(createHttpError(400, 'VALIDATION_ERROR', 'Invalid request data', details))
}
