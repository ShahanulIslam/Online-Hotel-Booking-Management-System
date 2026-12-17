import { Router } from 'express'
import { body, param, query } from 'express-validator'
import { createHotelController } from '../controllers/hotelController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { authorizeRoles } from '../middleware/authorizeRoles.js'
import { validateRequest } from '../middleware/validateRequest.js'
import pool from '../config/db.js'

const pageValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
]

const publicListValidation = [
  ...pageValidation,
  query('keyword').optional().isString().trim().isLength({ max: 120 }),
  query('city').optional().isString().trim().isLength({ max: 100 }),
]

const hotelIdValidation = [
  param('id').isInt({ min: 1 }).withMessage('Hotel ID must be a positive integer'),
]

const hotelCreateValidation = [
  body('name').trim().isLength({ min: 2, max: 150 }).withMessage('Name must be 2 to 150 characters'),
  body('address').trim().isLength({ min: 2, max: 255 }).withMessage('Address must be 2 to 255 characters'),
  body('city').trim().isLength({ min: 2, max: 100 }).withMessage('City must be 2 to 100 characters'),
  body('description').optional({ values: 'null' }).isString().isLength({ max: 2000 }),
]

const hotelUpdateValidation = [
  ...hotelIdValidation,
  body().custom((value) => {
    const allowed = ['name', 'address', 'city', 'description']
    if (!Object.keys(value || {}).some((field) => allowed.includes(field))) {
      throw new Error('At least one hotel field must be supplied')
    }
    return true
  }),
  body('name').optional().trim().isLength({ min: 2, max: 150 }).withMessage('Name must be 2 to 150 characters'),
  body('address').optional().trim().isLength({ min: 2, max: 255 }).withMessage('Address must be 2 to 255 characters'),
  body('city').optional().trim().isLength({ min: 2, max: 100 }).withMessage('City must be 2 to 100 characters'),
  body('description').optional({ values: 'null' }).isString().isLength({ max: 2000 }),
]

export function createHotelRouter(controller = createHotelController(pool)) {
  const router = Router()
  router.get('/', publicListValidation, validateRequest, controller.listPublic)
  router.get('/:id', hotelIdValidation, validateRequest, controller.getPublicById)
  return router
}

export function createOwnerHotelRouter(controller = createHotelController(pool)) {
  const router = Router()
  router.use(authenticate, authorizeRoles('owner'))
  router.get('/', controller.listMine)
  router.post('/', hotelCreateValidation, validateRequest, controller.create)
  router.put('/:id', hotelUpdateValidation, validateRequest, controller.update)
  return router
}
