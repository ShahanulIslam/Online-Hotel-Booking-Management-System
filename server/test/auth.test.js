import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import bcrypt from 'bcrypt'
import express from 'express'
import { createAuthController } from '../controllers/authController.js'
import { createAuthRouter } from '../routes/authRoutes.js'

process.env.JWT_SECRET = 'test-secret-with-at-least-32-characters'
process.env.JWT_EXPIRES_IN = '1h'

const users = []
let nextId = 1

const pool = {
  async execute(sql, params) {
    if (sql.includes('INSERT INTO users')) {
      const [name, email, passwordHash, role] = params
      const duplicate = users.find((user) => user.email === email)

      if (duplicate) {
        const error = new Error('Duplicate email')
        error.code = 'ER_DUP_ENTRY'
        throw error
      }

      const user = {
        id: nextId++,
        name,
        email,
        password_hash: passwordHash,
        role,
        created_at: '2026-12-17T12:00:00.000Z',
      }
      users.push(user)
      return [{ insertId: user.id }]
    }

    if (sql.includes('WHERE email = ?')) {
      const user = users.find((item) => item.email === params[0])
      return [user ? [user] : []]
    }

    if (sql.includes('WHERE id = ?')) {
      const user = users.find((item) => item.id === Number(params[0]))
      return [user ? [user] : []]
    }

    throw new Error(`Unexpected SQL: ${sql}`)
  },
}

const app = express()
app.use(express.json())
app.use('/api/auth', createAuthRouter(createAuthController(pool)))
app.use((error, req, res, _next) => {
  res.status(error.statusCode || 500).json({
    success: false,
    error: {
      code: error.code || 'INTERNAL_SERVER_ERROR',
      message: error.message,
      details: error.details || [],
    },
  })
})

let server
let baseUrl

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  baseUrl = `http://127.0.0.1:${address.port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'content-type': 'application/json',
      ...options.headers,
    },
  })

  return {
    status: response.status,
    body: await response.json(),
  }
}

test('registers a customer and never exposes password_hash', async () => {
  const response = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Test Customer',
      email: 'customer@example.com',
      password: 'Password123',
    }),
  })

  assert.equal(response.status, 201)
  assert.equal(response.body.success, true)
  assert.equal(response.body.data.user.email, 'customer@example.com')
  assert.equal(response.body.data.user.role, 'customer')
  assert.equal('password_hash' in response.body.data.user, false)
  assert.equal(typeof response.body.data.token, 'string')

  const storedUser = users.find((user) => user.email === 'customer@example.com')
  assert.equal(await bcrypt.compare('Password123', storedUser.password_hash), true)
})

test('rejects duplicate email registration', async () => {
  const response = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Another Customer',
      email: 'customer@example.com',
      password: 'Password123',
    }),
  })

  assert.equal(response.status, 409)
  assert.equal(response.body.error.code, 'EMAIL_EXISTS')
})

test('logs in and retrieves the current user', async () => {
  const loginResponse = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'customer@example.com',
      password: 'Password123',
    }),
  })

  assert.equal(loginResponse.status, 200)
  assert.equal(loginResponse.body.data.user.email, 'customer@example.com')

  const meResponse = await request('/api/auth/me', {
    headers: {
      authorization: `Bearer ${loginResponse.body.data.token}`,
    },
  })

  assert.equal(meResponse.status, 200)
  assert.equal(meResponse.body.data.user.email, 'customer@example.com')
  assert.equal('password_hash' in meResponse.body.data.user, false)
})

test('rejects invalid credentials and invalid tokens', async () => {
  const loginResponse = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'customer@example.com',
      password: 'WrongPassword123',
    }),
  })
  const meResponse = await request('/api/auth/me', {
    headers: {
      authorization: 'Bearer invalid-token',
    },
  })

  assert.equal(loginResponse.status, 401)
  assert.equal(loginResponse.body.error.code, 'INVALID_CREDENTIALS')
  assert.equal(meResponse.status, 401)
  assert.equal(meResponse.body.error.code, 'INVALID_TOKEN')
})

test('rejects admin registration and invalid input', async () => {
  const adminResponse = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Not Allowed',
      email: 'admin2@example.com',
      password: 'Password123',
      role: 'admin',
    }),
  })
  const invalidResponse = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
    }),
  })

  assert.equal(adminResponse.status, 400)
  assert.equal(adminResponse.body.error.code, 'VALIDATION_ERROR')
  assert.equal(invalidResponse.status, 400)
  assert.equal(invalidResponse.body.error.code, 'VALIDATION_ERROR')
})
