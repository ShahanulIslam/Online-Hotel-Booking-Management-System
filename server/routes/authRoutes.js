import { Router } from 'express'
import { body } from 'express-validator'
import { createAuthController } from '../controllers/authController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import {
  createLoginRateLimiter,
  createRegistrationRateLimiter,
} from '../middleware/authRateLimit.js'
import { validateRequest } from '../middleware/validateRequest.js'
import pool from '../config/db.js'

const registerValidation = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Name must be between 2 and 120 characters'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('A valid email is required')
    .isLength({ max: 254 })
    .withMessage('Email must be 254 characters or fewer')
    .normalizeEmail(),
  body('password')
    .isString()
    .isLength({ min: 8, max: 72 })
    .withMessage('Password must be between 8 and 72 characters')
    .matches(/[A-Za-z]/)
    .withMessage('Password must contain at least one letter')
    .matches(/[0-9]/)
    .withMessage('Password must contain at least one number'),
  body('role')
    .optional()
    .isIn(['customer', 'owner'])
    .withMessage('Role must be customer or owner'),
]

const loginValidation = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('A valid email is required')
    .normalizeEmail(),
  body('password')
    .isString()
    .notEmpty()
    .withMessage('Password is required'),
]

const loginRateLimiter = createLoginRateLimiter()
const registrationRateLimiter = createRegistrationRateLimiter()

export function createAuthRouter(controller = createAuthController(pool), options = {}) {
  const router = Router()
  const loginLimiter = options.loginLimiter || loginRateLimiter
  const registerLimiter = options.registerLimiter || registrationRateLimiter

  router.post(
    '/register',
    registerLimiter,
    registerValidation,
    validateRequest,
    controller.register,
  )
  router.post('/login', loginLimiter, loginValidation, validateRequest, controller.login)
  router.get('/me', authenticate, controller.me)

  return router
}
