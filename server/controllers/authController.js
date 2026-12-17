import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { createHttpError } from '../utils/httpError.js'

const USER_COLUMNS =
  'id, name, email, role, created_at'

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw createHttpError(500, 'JWT_CONFIG_ERROR', 'JWT secret is not configured')
  }

  return process.env.JWT_SECRET
}

function createToken(user) {
  return jwt.sign(
    { role: user.role },
    getJwtSecret(),
    {
      subject: String(user.id),
      expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    },
  )
}

function formatUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
  }
}

function isDuplicateEmail(error) {
  return error.code === 'ER_DUP_ENTRY' || error.errno === 1062
}

export function createAuthController(pool) {
  async function register(req, res, next) {
    try {
      const role = req.body.role || 'customer'
      const passwordHash = await bcrypt.hash(req.body.password, 10)
      const [result] = await pool.execute(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES (?, ?, ?, ?)`,
        [req.body.name, req.body.email, passwordHash, role],
      )

      const [rows] = await pool.execute(
        `SELECT ${USER_COLUMNS}
         FROM users
         WHERE id = ?`,
        [result.insertId],
      )

      const user = formatUser(rows[0])

      res.status(201).json({
        success: true,
        data: {
          user,
          token: createToken(user),
        },
      })
    } catch (error) {
      if (isDuplicateEmail(error)) {
        next(createHttpError(409, 'EMAIL_EXISTS', 'An account with this email already exists'))
        return
      }

      next(error)
    }
  }

  async function login(req, res, next) {
    try {
      const [rows] = await pool.execute(
        `SELECT id, name, email, password_hash, role, created_at
         FROM users
         WHERE email = ?`,
        [req.body.email],
      )

      if (rows.length === 0) {
        next(createHttpError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect'))
        return
      }

      const storedUser = rows[0]
      const passwordMatches = await bcrypt.compare(
        req.body.password,
        storedUser.password_hash,
      )

      if (!passwordMatches) {
        next(createHttpError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect'))
        return
      }

      const user = formatUser(storedUser)

      res.status(200).json({
        success: true,
        data: {
          user,
          token: createToken(user),
        },
      })
    } catch (error) {
      next(error)
    }
  }

  async function me(req, res, next) {
    try {
      const [rows] = await pool.execute(
        `SELECT ${USER_COLUMNS}
         FROM users
         WHERE id = ?`,
        [req.user.id],
      )

      if (rows.length === 0) {
        next(createHttpError(401, 'USER_NOT_FOUND', 'Authenticated user no longer exists'))
        return
      }

      res.status(200).json({
        success: true,
        data: {
          user: formatUser(rows[0]),
        },
      })
    } catch (error) {
      next(error)
    }
  }

  return { register, login, me }
}
