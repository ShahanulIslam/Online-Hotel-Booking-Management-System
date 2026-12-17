import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import { createOwnerController } from '../controllers/ownerController.js'
import { createOwnerRouter } from '../routes/ownerRoutes.js'

process.env.JWT_SECRET = 'test-secret-with-at-least-32-characters'

const state = {
  bookings: [],
  room: { id: 5, is_available: 1, owner_id: 7 },
  events: [],
  queries: [],
}

function bookingRow(booking) {
  return {
    ...booking,
    customer_id: booking.user_id,
    customer_name: 'Test Customer',
    customer_email: 'customer@example.com',
    nested_room_id: booking.room_id,
    room_name: 'Ocean View Room',
    nested_hotel_id: 3,
    hotel_name: 'Seaside Hotel',
    hotel_city: 'Mumbai',
    owner_id: booking.owner_id,
  }
}

function executeStatement(sql, params = []) {
  const statement = sql.replace(/\s+/g, ' ').trim()
  state.queries.push({ statement, params })

  if (statement.includes('AS total_rooms')) {
    return [[{
      total_rooms: 8,
      total_bookings: 25,
      pending_bookings: 4,
      confirmed_bookings: 15,
      cancelled_bookings: 6,
      upcoming_checkins: 3,
      monthly_revenue: 125000,
    }]]
  }

  if (statement.startsWith('SELECT b.id') && statement.includes('WHERE h.owner_id = ?')) {
    let rows = state.bookings.filter((booking) => booking.owner_id === Number(params[0]))
    if (statement.includes('AND b.status = ?')) {
      rows = rows.filter((booking) => booking.status === params[1])
    }
    return [rows.map(bookingRow)]
  }

  if (statement.startsWith('SELECT b.id') && statement.includes('WHERE b.id = ?')) {
    const found = state.bookings.find((booking) => booking.id === Number(params[0]))
    return [found ? [bookingRow(found)] : []]
  }

  if (statement.startsWith('SELECT b.id, b.user_id') && statement.includes('FOR UPDATE')) {
    const found = state.bookings.find((booking) => booking.id === Number(params[0]))
    return [found ? [{ ...found }] : []]
  }

  if (statement.startsWith('SELECT id, is_available FROM rooms')) {
    return [state.room.id === Number(params[0]) ? [{ ...state.room }] : []]
  }

  if (statement.startsWith('SELECT id FROM bookings WHERE room_id = ?')) {
    const [roomId, bookingId, checkOut, checkIn] = params
    const found = state.bookings.find((booking) =>
      booking.room_id === Number(roomId)
      && booking.id !== Number(bookingId)
      && ['pending', 'confirmed'].includes(booking.status)
      && booking.check_in < checkOut
      && booking.check_out > checkIn)
    return [found ? [{ id: found.id }] : []]
  }

  if (statement.startsWith("UPDATE bookings SET status = 'confirmed'")) {
    const booking = state.bookings.find((item) => item.id === Number(params[0]))
    if (booking) booking.status = 'confirmed'
    return [{ affectedRows: booking ? 1 : 0 }]
  }

  if (statement.startsWith("UPDATE bookings SET status = 'cancelled'")) {
    const booking = state.bookings.find((item) => item.id === Number(params[0]))
    if (booking) booking.status = 'cancelled'
    return [{ affectedRows: booking ? 1 : 0 }]
  }

  throw new Error(`Unexpected SQL: ${statement}`)
}

const pool = {
  async execute(sql, params) {
    return executeStatement(sql, params)
  },
  async getConnection() {
    return {
      async beginTransaction() {
        state.events.push('begin')
      },
      async commit() {
        state.events.push('commit')
      },
      async rollback() {
        state.events.push('rollback')
      },
      release() {
        state.events.push('release')
      },
      async execute(sql, params) {
        return executeStatement(sql, params)
      },
    }
  },
}

const app = express()
app.use(express.json())
app.use('/api/owner', createOwnerRouter(createOwnerController(pool, () => {
  return Date.UTC(2026, 11, 18, 12)
})))
app.use((error, req, res, _next) => {
  res.status(error.statusCode || error.status || 500).json({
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
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

function ownerToken(id = 7) {
  return jwt.sign({ role: 'owner' }, process.env.JWT_SECRET, { subject: String(id) })
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${ownerToken()}`,
      ...options.headers,
    },
  })
  return { status: response.status, body: await response.json() }
}

function resetState(bookings = []) {
  state.bookings = bookings.map((booking) => ({ ...booking }))
  state.room = { id: 5, is_available: 1, owner_id: 7 }
  state.events = []
  state.queries = []
}

function pendingBooking(id = 10, ownerId = 7) {
  return {
    id,
    user_id: 44,
    room_id: 5,
    check_in: '2027-01-10',
    check_out: '2027-01-13',
    total_price: '10500.75',
    status: 'pending',
    created_at: '2026-12-18T12:00:00.000Z',
    owner_id: ownerId,
  }
}

test('returns owner stats and only owner bookings for a status filter', async () => {
  resetState([
    pendingBooking(),
    { ...pendingBooking(11, 9), status: 'confirmed' },
  ])

  const statsResponse = await request('/api/owner/stats')
  const bookingsResponse = await request('/api/owner/bookings?status=pending')

  assert.equal(statsResponse.status, 200, JSON.stringify(statsResponse.body))
  assert.deepEqual(statsResponse.body.data.stats, {
    total_rooms: 8,
    total_bookings: 25,
    pending_bookings: 4,
    confirmed_bookings: 15,
    cancelled_bookings: 6,
    upcoming_checkins: 3,
    monthly_revenue: 125000,
  })
  assert.equal(bookingsResponse.status, 200)
  assert.deepEqual(bookingsResponse.body.data.bookings.map((booking) => booking.id), [10])
})

test('validates owner booking filters and IDs', async () => {
  const statusResponse = await request('/api/owner/bookings?status=invalid')
  const idResponse = await request('/api/owner/bookings/not-an-id')

  assert.equal(statusResponse.status, 400)
  assert.equal(statusResponse.body.error.code, 'VALIDATION_ERROR')
  assert.equal(idResponse.status, 400)
  assert.equal(idResponse.body.error.code, 'VALIDATION_ERROR')
})

test('returns booking details only for the authenticated owner', async () => {
  resetState([pendingBooking(), pendingBooking(11, 9)])

  const ownResponse = await request('/api/owner/bookings/10')
  const otherResponse = await request('/api/owner/bookings/11')

  assert.equal(ownResponse.status, 200)
  assert.equal(ownResponse.body.data.booking.customer.email, 'customer@example.com')
  assert.equal(otherResponse.status, 403)
  assert.equal(otherResponse.body.error.code, 'FORBIDDEN')
})

test('confirms pending bookings after locking the room and checking overlap', async () => {
  resetState([pendingBooking()])

  const response = await request('/api/owner/bookings/10/confirm', { method: 'PATCH' })

  assert.equal(response.status, 200)
  assert.equal(response.body.data.booking.status, 'confirmed')
  assert.deepEqual(state.events, ['begin', 'commit', 'release'])
  assert.ok(state.queries.some((query) => query.statement.includes('FOR UPDATE')))
  assert.ok(state.queries.some((query) => query.statement.includes("status IN ('pending', 'confirmed')")))
})

test('rolls back confirmation when a pending or confirmed overlap exists', async () => {
  resetState([
    pendingBooking(),
    { ...pendingBooking(12), check_in: '2027-01-11', check_out: '2027-01-12' },
  ])

  const response = await request('/api/owner/bookings/10/confirm', { method: 'PATCH' })

  assert.equal(response.status, 409)
  assert.equal(response.body.error.code, 'BOOKING_OVERLAP')
  assert.equal(state.bookings[0].status, 'pending')
  assert.deepEqual(state.events, ['begin', 'rollback', 'release'])
})

test('rolls back confirmation when the room is unavailable', async () => {
  resetState([pendingBooking()])
  state.room.is_available = 0

  const response = await request('/api/owner/bookings/10/confirm', { method: 'PATCH' })

  assert.equal(response.status, 409)
  assert.equal(response.body.error.code, 'ROOM_NOT_AVAILABLE')
  assert.equal(state.bookings[0].status, 'pending')
  assert.deepEqual(state.events, ['begin', 'rollback', 'release'])
})

test('rejects pending bookings and denies customer access', async () => {
  resetState([pendingBooking()])

  const response = await request('/api/owner/bookings/10/reject', { method: 'PATCH' })
  const customerResponse = await request('/api/owner/stats', {
    headers: {
      authorization: `Bearer ${jwt.sign(
        { role: 'customer' },
        process.env.JWT_SECRET,
        { subject: '44' },
      )}`,
    },
  })

  assert.equal(response.status, 200)
  assert.equal(response.body.data.booking.status, 'cancelled')
  assert.equal(customerResponse.status, 403)
  assert.equal(customerResponse.body.error.code, 'FORBIDDEN')
})
