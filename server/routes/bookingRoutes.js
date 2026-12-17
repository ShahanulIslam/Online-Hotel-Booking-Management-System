import { Router } from 'express'
import { body, param } from 'express-validator'
import { createBookingController } from '../controllers/bookingController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { authorizeRoles } from '../middleware/authorizeRoles.js'
import { validateRequest } from '../middleware/validateRequest.js'
import pool from '../config/db.js'

const datePattern = /^\d{4}-\d{2}-\d{2}$/

function isRealDate(value) {
  if (typeof value !== 'string' || !datePattern.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

const bookingIdValidation = [
  param('id').isInt({ min: 1 }).withMessage('Booking ID must be a positive integer'),
]

const createValidation = [
  body('room_id').isInt({ min: 1 }).withMessage('A valid room_id is required').toInt(),
  body('check_in').custom(isRealDate).withMessage('Check-in must be a valid YYYY-MM-DD date'),
  body('check_out').custom(isRealDate).withMessage('Check-out must be a valid YYYY-MM-DD date'),
]

export function createBookingRouter(controller = createBookingController(pool)) {
  const router = Router()
  router.use(authenticate, authorizeRoles('customer'))
  router.post('/', createValidation, validateRequest, controller.create)
  router.get('/my', controller.listMine)
  router.get('/:id', bookingIdValidation, validateRequest, controller.getMineById)
  router.patch('/:id/cancel', bookingIdValidation, validateRequest, controller.cancel)
  return router
}
