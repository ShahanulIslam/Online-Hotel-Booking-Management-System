import { Router } from 'express'
import { body, param, query } from 'express-validator'
import { createRoomController } from '../controllers/roomController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { authorizeRoles } from '../middleware/authorizeRoles.js'
import { normalizeRoomFacilities, receiveRoomImage } from '../middleware/roomImageUpload.js'
import { validateRequest } from '../middleware/validateRequest.js'
import pool from '../config/db.js'

const datePattern = /^\d{4}-\d{2}-\d{2}$/
const roomFields = [
  'hotel_id',
  'name',
  'type',
  'price_per_night',
  'capacity',
  'facilities',
  'image_url',
  'is_available',
]

function isRealDate(value) {
  if (typeof value !== 'string' || !datePattern.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function isBooleanValue(value) {
  return value === true || value === false || value === 'true' || value === 'false'
}

function isFacilitiesArray(value) {
  return Array.isArray(value)
    && value.length <= 30
    && value.every((facility) => typeof facility === 'string'
      && /^[a-z0-9_-]{1,50}$/i.test(facility))
}

const roomListValidation = [
  query('keyword').optional().isString().trim().isLength({ max: 120 }),
  query('city').optional().isString().trim().isLength({ max: 100 }),
  query('minPrice').optional().isFloat({ min: 0 }).withMessage('Minimum price must be non-negative'),
  query('maxPrice').optional().isFloat({ min: 0 }).withMessage('Maximum price must be non-negative'),
  query('maxPrice').custom((value, { req }) => {
    if (value !== undefined && req.query.minPrice !== undefined
      && Number(value) < Number(req.query.minPrice)) {
      throw new Error('Maximum price must be greater than or equal to minimum price')
    }
    return true
  }),
  query('capacity').optional().isInt({ min: 1, max: 50 }).withMessage('Capacity must be between 1 and 50'),
  query('hotel_id').optional().isInt({ min: 1 }).withMessage('Hotel ID must be a positive integer'),
  query('facilities').optional().custom((value) => {
    const values = Array.isArray(value) ? value : String(value).split(',')
    if (!values.every((item) => /^[a-z0-9_-]{1,50}$/i.test(String(item).trim()))) {
      throw new Error('Facilities must be comma-separated facility names')
    }
    return true
  }),
  query('check_in').optional().custom(isRealDate).withMessage('Check-in must be a valid YYYY-MM-DD date'),
  query('check_out').optional().custom(isRealDate).withMessage('Check-out must be a valid YYYY-MM-DD date'),
  query('check_out').custom((value, { req }) => {
    if (Boolean(value) !== Boolean(req.query.check_in)) {
      throw new Error('Check-in and check-out must be supplied together')
    }
    if (value && value <= req.query.check_in) {
      throw new Error('Check-out must be after check-in')
    }
    return true
  }),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
  query('sort').optional({ values: 'falsy' }).isIn(['price_asc', 'price_desc', 'recommended'])
    .withMessage('Sort must be price_asc, price_desc, or recommended'),
]

const roomIdValidation = [
  param('id').isInt({ min: 1 }).withMessage('Room ID must be a positive integer'),
]

const roomCreateValidation = [
  body('hotel_id').isInt({ min: 1 }).withMessage('A valid hotel_id is required').toInt(),
  body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Name must be 2 to 120 characters'),
  body('type').trim().isLength({ min: 2, max: 60 }).withMessage('Type must be 2 to 60 characters'),
  body('price_per_night').isFloat({ gt: 0 }).withMessage('Price must be greater than zero').toFloat(),
  body('capacity').isInt({ min: 1, max: 50 }).withMessage('Capacity must be between 1 and 50').toInt(),
  body('facilities').optional().custom(isFacilitiesArray).withMessage('Facilities must be an array of facility names'),
  body('image_url').optional({ values: 'falsy' }).isURL().withMessage('Image URL must be valid'),
  body('is_available').optional().custom(isBooleanValue).withMessage('is_available must be true or false'),
]

const roomUpdateValidation = [
  ...roomIdValidation,
  body().custom((value, { req }) => {
    if (!Object.keys(value || {}).some((field) => roomFields.includes(field)) && !req.file) {
      throw new Error('At least one room field must be supplied')
    }
    return true
  }),
  body('hotel_id').optional().isInt({ min: 1 }).withMessage('hotel_id must be a positive integer').toInt(),
  body('name').optional().trim().isLength({ min: 2, max: 120 }).withMessage('Name must be 2 to 120 characters'),
  body('type').optional().trim().isLength({ min: 2, max: 60 }).withMessage('Type must be 2 to 60 characters'),
  body('price_per_night').optional().isFloat({ gt: 0 }).withMessage('Price must be greater than zero').toFloat(),
  body('capacity').optional().isInt({ min: 1, max: 50 }).withMessage('Capacity must be between 1 and 50').toInt(),
  body('facilities').optional().custom(isFacilitiesArray).withMessage('Facilities must be an array of facility names'),
  body('image_url').optional({ values: 'falsy' }).isURL().withMessage('Image URL must be valid'),
  body('is_available').optional().custom(isBooleanValue).withMessage('is_available must be true or false'),
]

const ownerRoomListValidation = [
  query('hotel_id').optional().isInt({ min: 1 }).withMessage('Hotel ID must be a positive integer'),
]

export function createRoomRouter(controller = createRoomController(pool)) {
  const router = Router()
  router.get('/', roomListValidation, validateRequest, controller.listPublic)
  router.get('/:id', roomIdValidation, validateRequest, controller.getPublicById)
  router.post(
    '/',
    authenticate,
    authorizeRoles('owner'),
    receiveRoomImage,
    normalizeRoomFacilities,
    roomCreateValidation,
    validateRequest,
    controller.create,
  )
  router.put(
    '/:id',
    authenticate,
    authorizeRoles('owner'),
    receiveRoomImage,
    normalizeRoomFacilities,
    roomUpdateValidation,
    validateRequest,
    controller.update,
  )
  router.delete(
    '/:id',
    authenticate,
    authorizeRoles('owner'),
    roomIdValidation,
    validateRequest,
    controller.remove,
  )
  return router
}

export function createOwnerRoomRouter(controller = createRoomController(pool)) {
  const router = Router()
  router.use(authenticate, authorizeRoles('owner'))
  router.get('/', ownerRoomListValidation, validateRequest, controller.listOwnerRooms)
  return router
}
