import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import { createAdminController } from '../controllers/adminController.js'
import { createAdminRouter } from '../routes/adminRoutes.js'

process.env.JWT_SECRET = 'test-secret-with-at-least-32-characters'

const bookings = [
  {
    id: 10,
    user_id: 44,
    room_id: 5,
    check_in: '2027-01-10',
    check_out: '2027-01-13',
    total_price: '10500.75',
    status: 'pending',
    created_at: '2026-12-18T12:00:00.000Z',
  },
  {
    id: 11,
    user_id: 45,
    room_id: 6,
    check_in: '2027-02-10',
    check_out: '2027-02-12',
    total_price: '7000.50',
    status: 'confirmed',
    created_at: '2026-12-18T13:00:00.000Z',
  },
]

function bookingRow(booking) {
  return {
    ...booking,
    customer_id: booking.user_id,
    customer_name: `Customer ${booking.user_id}`,
    customer_email: `customer${booking.user_id}@example.com`,
    nested_room_id: booking.room_id,
    room_name: `Room ${booking.room_id}`,
    nested_hotel_id: 3,
    hotel_name: 'Seaside Hotel',
    hotel_city: 'Mumbai',
  }
}

const pool = {
  async execute(sql, params = []) {
    const statement = sql.replace(/\s+/g, ' ').trim()

    if (statement.includes('AS total_bookings')) {
      return [[{
        total_bookings: 2,
        pending_bookings: 1,
        confirmed_bookings: 1,
        cancelled_bookings: 0,
        confirmed_revenue: '7000.50',
      }]]
    }

    if (statement.startsWith('SELECT b.id') && statement.includes('WHERE b.id = ?')) {
      const found = bookings.find((booking) => booking.id === Number(params[0]))
      return [found ? [bookingRow(found)] : []]
    }

    if (statement.startsWith('SELECT b.id')) {
      let rows = bookings
      if (statement.includes('WHERE b.status = ?')) {
        rows = rows.filter((booking) => booking.status === params[0])
      }
      return [rows.map(bookingRow)]
    }

    throw new Error(`Unexpected SQL: ${statement}`)
  },
}

const app = express()
app.use(express.json())
app.use('/api/admin', createAdminRouter(createAdminController(pool)))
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

function token(role, id = 99) {
  return jwt.sign({ role }, process.env.JWT_SECRET, { subject: String(id) })
}

async function request(path, role = 'admin') {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: {
      authorization: `Bearer ${token(role)}`,
    },
  })
  return { status: response.status, body: await response.json() }
}

test('admin can list all customer bookings and dashboard stats', async () => {
  const listResponse = await request('/api/admin/bookings')
  const statsResponse = await request('/api/admin/stats')

  assert.equal(listResponse.status, 200)
  assert.deepEqual(listResponse.body.data.bookings.map((booking) => booking.id), [10, 11])
  assert.equal(listResponse.body.data.bookings[0].customer.email, 'customer44@example.com')
  assert.equal(statsResponse.status, 200)
  assert.deepEqual(statsResponse.body.data.stats, {
    total_bookings: 2,
    pending_bookings: 1,
    confirmed_bookings: 1,
    cancelled_bookings: 0,
    confirmed_revenue: 7000.5,
  })
})

test('admin can retrieve booking details and filter by status', async () => {
  const detailResponse = await request('/api/admin/bookings/10')
  const filterResponse = await request('/api/admin/bookings?status=confirmed')

  assert.equal(detailResponse.status, 200)
  assert.equal(detailResponse.body.data.booking.id, 10)
  assert.equal(filterResponse.status, 200)
  assert.deepEqual(filterResponse.body.data.bookings.map((booking) => booking.id), [11])
})

test('customer and owner roles cannot access admin booking APIs', async () => {
  const customerResponse = await request('/api/admin/bookings', 'customer')
  const ownerResponse = await request('/api/admin/stats', 'owner')

  assert.equal(customerResponse.status, 403)
  assert.equal(customerResponse.body.error.code, 'FORBIDDEN')
  assert.equal(ownerResponse.status, 403)
  assert.equal(ownerResponse.body.error.code, 'FORBIDDEN')
})

test('admin booking status filter and ID are validated', async () => {
  const statusResponse = await request('/api/admin/bookings?status=invalid')
  const idResponse = await request('/api/admin/bookings/not-an-id')

  assert.equal(statusResponse.status, 400)
  assert.equal(statusResponse.body.error.code, 'VALIDATION_ERROR')
  assert.equal(idResponse.status, 400)
  assert.equal(idResponse.body.error.code, 'VALIDATION_ERROR')
})
