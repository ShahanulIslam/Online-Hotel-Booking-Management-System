import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import { createBookingController } from '../controllers/bookingController.js'
import { createBookingRouter } from '../routes/bookingRoutes.js'

process.env.JWT_SECRET = 'test-secret-with-at-least-32-characters'

const now = Date.UTC(2026, 11, 18, 12)
const room = { id: 5, price_per_night: '3500.25', is_available: 1 }
const state = {
  bookings: [],
  nextId: 1,
  events: [],
  queries: [],
}

function bookingDetail(booking) {
  return {
    ...booking,
    nested_room_id: room.id,
    room_name: 'Ocean View Room',
    room_type: 'deluxe',
    room_price_per_night: room.price_per_night,
    room_image_url: 'https://example.com/room.jpg',
    nested_hotel_id: 3,
    hotel_name: 'Seaside Hotel',
    hotel_city: 'Mumbai',
  }
}

function executeStatement(sql, params = []) {
  const statement = sql.replace(/\s+/g, ' ').trim()
  state.queries.push({ statement, params })

  if (statement.startsWith('SELECT id, price_per_night, is_available FROM rooms')) {
    return [Number(params[0]) === room.id ? [{ ...room }] : []]
  }
  if (statement.startsWith('SELECT id FROM bookings')) {
    const [roomId, checkOut, checkIn] = params
    const found = state.bookings.filter((booking) =>
      booking.room_id === Number(roomId)
      && booking.status === 'confirmed'
      && booking.check_in < checkOut
      && booking.check_out > checkIn)
    return [found.map(({ id }) => ({ id }))]
  }
  if (statement.startsWith('INSERT INTO bookings')) {
    const [userId, roomId, checkIn, checkOut, totalPrice] = params
    const booking = {
      id: state.nextId++,
      user_id: userId,
      room_id: roomId,
      check_in: checkIn,
      check_out: checkOut,
      total_price: totalPrice,
      status: 'pending',
      created_at: '2026-12-18T12:00:00.000Z',
    }
    state.bookings.push(booking)
    return [{ insertId: booking.id }]
  }
  if (statement.startsWith('SELECT b.id')) {
    let rows = state.bookings
    if (statement.includes('WHERE b.id = ? AND b.user_id = ?')) {
      rows = rows.filter((item) => item.id === Number(params[0]) && item.user_id === Number(params[1]))
    } else if (statement.includes('WHERE b.user_id = ?')) {
      rows = rows.filter((item) => item.user_id === Number(params[0]))
    }
    return [rows.map(bookingDetail)]
  }
  if (statement.startsWith('SELECT id, user_id, room_id, check_in, check_out, total_price, status, created_at')) {
    const found = state.bookings.filter((item) => item.id === Number(params[0]))
    return [found.map((item) => ({ ...item }))]
  }
  if (statement.startsWith("UPDATE bookings SET status = 'cancelled'")) {
    const booking = state.bookings.find(
      (item) => item.id === Number(params[0]) && item.user_id === Number(params[1]),
    )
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
app.use('/api/bookings', createBookingRouter(createBookingController(pool, () => now)))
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

function customerToken(id = 44, role = 'customer') {
  return jwt.sign({ role }, process.env.JWT_SECRET, { subject: String(id) })
}

function resetState(bookings = []) {
  state.bookings = bookings.map((booking) => ({ ...booking }))
  state.nextId = Math.max(0, ...state.bookings.map((item) => item.id)) + 1
  state.events = []
  state.queries = []
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${customerToken()}`,
      ...options.headers,
    },
  })
  return { status: response.status, body: await response.json() }
}

const newBooking = {
  room_id: 5,
  check_in: '2027-01-10',
  check_out: '2027-01-13',
  total_price: 1,
  user_id: 999,
}

test('creates a pending booking with database price in a locked transaction', async () => {
  resetState()
  const response = await request('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(newBooking),
  })

  assert.equal(response.status, 201)
  assert.equal(response.body.data.booking.user_id, 44)
  assert.equal(response.body.data.booking.total_price, 10500.75)
  assert.equal(response.body.data.booking.status, 'pending')
  assert.equal(response.body.data.booking.room.hotel.name, 'Seaside Hotel')
  assert.deepEqual(state.events, ['begin', 'commit', 'release'])
  assert.ok(state.queries.some((query) => query.statement.includes('FOR UPDATE')))
})

test('allows an overlapping pending booking but rejects a confirmed overlap', async () => {
  const overlappingPending = {
    id: 2,
    user_id: 71,
    room_id: 5,
    check_in: '2027-01-11',
    check_out: '2027-01-12',
    total_price: '3500.25',
    status: 'pending',
    created_at: '2026-12-17T12:00:00.000Z',
  }
  resetState([overlappingPending])
  const pendingResponse = await request('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(newBooking),
  })
  assert.equal(pendingResponse.status, 201)

  resetState([{ ...overlappingPending, status: 'confirmed' }])
  const confirmedResponse = await request('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(newBooking),
  })
  assert.equal(confirmedResponse.status, 409)
  assert.equal(confirmedResponse.body.error.code, 'BOOKING_OVERLAP')
  assert.deepEqual(state.events, ['begin', 'rollback', 'release'])
})

test('rejects invalid date order and unavailable rooms without committing', async () => {
  resetState()
  const response = await request('/api/bookings', {
    method: 'POST',
    body: JSON.stringify({ ...newBooking, check_out: '2027-01-09' }),
  })
  assert.equal(response.status, 422)
  assert.equal(response.body.error.code, 'VALIDATION_ERROR')
  assert.deepEqual(state.events, [])

  room.is_available = 0
  const unavailableResponse = await request('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(newBooking),
  })
  room.is_available = 1
  assert.equal(unavailableResponse.status, 409)
  assert.equal(unavailableResponse.body.error.code, 'ROOM_NOT_AVAILABLE')
  assert.deepEqual(state.events, ['begin', 'rollback', 'release'])
})

test('returns only the authenticated customer bookings and hides other IDs', async () => {
  resetState([
    {
      id: 4,
      user_id: 44,
      room_id: 5,
      check_in: '2027-01-10',
      check_out: '2027-01-11',
      total_price: '3500.25',
      status: 'pending',
      created_at: '2026-12-18T12:00:00.000Z',
    },
    {
      id: 5,
      user_id: 71,
      room_id: 5,
      check_in: '2027-02-10',
      check_out: '2027-02-11',
      total_price: '3500.25',
      status: 'pending',
      created_at: '2026-12-18T12:00:00.000Z',
    },
  ])
  const listResponse = await request('/api/bookings/my')
  const otherResponse = await request('/api/bookings/5')
  const ownResponse = await request('/api/bookings/4')

  assert.equal(listResponse.status, 200)
  assert.deepEqual(listResponse.body.data.bookings.map((item) => item.id), [4])
  assert.equal(otherResponse.status, 404)
  assert.equal(otherResponse.body.error.code, 'BOOKING_NOT_FOUND')
  assert.equal(ownResponse.status, 200)
  assert.equal(ownResponse.body.data.booking.id, 4)
})

test('cancels only an owned pending or confirmed booking more than 24 hours away', async () => {
  resetState([{
    id: 8,
    user_id: 44,
    room_id: 5,
    check_in: '2027-01-10',
    check_out: '2027-01-12',
    total_price: '7000.50',
    status: 'pending',
    created_at: '2026-12-18T12:00:00.000Z',
  }])
  const response = await request('/api/bookings/8/cancel', { method: 'PATCH' })
  assert.equal(response.status, 200)
  assert.equal(response.body.data.booking.status, 'cancelled')
  assert.equal(response.body.data.booking.room.name, 'Ocean View Room')
  assert.deepEqual(state.events, ['begin', 'commit', 'release'])

  resetState([{
    id: 9,
    user_id: 44,
    room_id: 5,
    check_in: '2026-12-19',
    check_out: '2026-12-20',
    total_price: '3500.25',
    status: 'pending',
    created_at: '2026-12-18T12:00:00.000Z',
  }])
  const tooLateResponse = await request('/api/bookings/9/cancel', { method: 'PATCH' })
  assert.equal(tooLateResponse.status, 422)
  assert.equal(state.bookings[0].status, 'pending')
  assert.deepEqual(state.events, ['begin', 'rollback', 'release'])
})
