import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import express from 'express'
import {
  createLoginRateLimiter,
  createRegistrationRateLimiter,
} from '../middleware/authRateLimit.js'
import { createAuthRouter } from '../routes/authRoutes.js'

const controller = {
  register(req, res) {
    res.status(201).json({ success: true, data: { user: { email: req.body.email } } })
  },
  login(req, res) {
    res.status(200).json({ success: true, data: { user: { email: req.body.email } } })
  },
  me(req, res) {
    res.status(200).json({ success: true, data: { user: { id: 1 } } })
  },
}

const app = express()
app.use(express.json())
app.use('/api/auth', createAuthRouter(controller, {
  loginLimiter: createLoginRateLimiter({ limit: 2, windowMs: 60 * 1000 }),
  registerLimiter: createRegistrationRateLimiter({ limit: 2, windowMs: 60 * 1000 }),
}))

let server
let baseUrl

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

async function request(path, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  return {
    status: response.status,
    body: await response.json(),
    retryAfter: response.headers.get('retry-after'),
  }
}

test('rate limits repeated login attempts for the same IP and email', async () => {
  const body = {
    email: 'limited@example.com',
    password: 'Password123',
  }

  assert.equal((await request('/api/auth/login', body)).status, 200)
  assert.equal((await request('/api/auth/login', body)).status, 200)

  const limited = await request('/api/auth/login', body)
  assert.equal(limited.status, 429)
  assert.equal(limited.body.error.code, 'RATE_LIMIT_EXCEEDED')
  assert.ok(limited.retryAfter)

  const differentAccount = await request('/api/auth/login', {
    ...body,
    email: 'different@example.com',
  })
  assert.equal(differentAccount.status, 200)
})

test('rate limits repeated registration attempts by IP', async () => {
  const first = await request('/api/auth/register', {
    name: 'First User',
    email: 'first@example.com',
    password: 'Password123',
  })
  const second = await request('/api/auth/register', {
    name: 'Second User',
    email: 'second@example.com',
    password: 'Password123',
  })
  const limited = await request('/api/auth/register', {
    name: 'Third User',
    email: 'third@example.com',
    password: 'Password123',
  })

  assert.equal(first.status, 201)
  assert.equal(second.status, 201)
  assert.equal(limited.status, 429)
  assert.equal(limited.body.error.code, 'RATE_LIMIT_EXCEEDED')
  assert.ok(limited.retryAfter)
})
