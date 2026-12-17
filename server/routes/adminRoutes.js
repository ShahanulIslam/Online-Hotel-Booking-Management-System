import { Router } from 'express'
import { param, query } from 'express-validator'
import { createAdminController } from '../controllers/adminController.js'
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

export function createAdminRouter(controller = createAdminController(pool)) {
  const router = Router()
  router.use(authenticate, authorizeRoles('admin'))

  router.get('/stats', controller.stats)
  router.get('/bookings', bookingListValidation, validateRequest, controller.listBookings)
  router.get('/bookings/:id', bookingIdValidation, validateRequest, controller.getBooking)

  return router
}
