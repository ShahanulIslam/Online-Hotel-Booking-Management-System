import { Router } from 'express'
import { param, query } from 'express-validator'
import { createOwnerController } from '../controllers/ownerController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { authorizeRoles } from '../middleware/authorizeRoles.js'
import { validateRequest } from '../middleware/validateRequest.js'
import pool from '../config/db.js'

const bookingIdValidation = [
  param('id').isInt({ min: 1 }).withMessage('Booking ID must be a positive integer'),
]

const bookingListValidation = [
  query('status')
    .optional()
    .isIn(['all', 'pending', 'confirmed', 'cancelled'])
    .withMessage('Status must be all, pending, confirmed, or cancelled'),
]

export function createOwnerRouter(controller = createOwnerController(pool)) {
  const router = Router()
  router.use(authenticate, authorizeRoles('owner'))

  router.get('/stats', controller.stats)
  router.get('/dashboard', controller.stats)
  router.get('/bookings', bookingListValidation, validateRequest, controller.listBookings)
  router.get('/bookings/:id', bookingIdValidation, validateRequest, controller.getBooking)
  router.patch(
    '/bookings/:id/confirm',
    bookingIdValidation,
    validateRequest,
    controller.confirm,
  )
  router.patch(
    '/bookings/:id/reject',
    bookingIdValidation,
    validateRequest,
    controller.reject,
  )

  return router
}
