import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import { createHotelController } from '../controllers/hotelController.js'
import { createRoomController } from '../controllers/roomController.js'
import { createHotelRouter, createOwnerHotelRouter } from '../routes/hotelRoutes.js'
import { createOwnerRoomRouter, createRoomRouter } from '../routes/roomRoutes.js'

process.env.JWT_SECRET = 'test-secret-with-at-least-32-characters'

const hotels = [
  {
    id: 1,
    owner_id: 7,
    name: 'Seaside Hotel',
    address: '12 Ocean Road',
    city: 'Mumbai',
    description: 'Near the beach',
  },
  {
    id: 2,
    owner_id: 9,
    name: 'Mountain Inn',
    address: '8 Highland Road',
    city: 'Manali',
    description: '',
  },
]
const room = {
  id: 10,
  hotel_id: 1,
  name: 'Ocean View Room',
  type: 'deluxe',
  price_per_night: '3500.00',
  capacity: 2,
  facilities: '["wifi","tv"]',
  image_url: 'https://example.com/room.jpg',
  is_available: 1,
  related_hotel_id: 1,
  related_owner_id: 7,
  hotel_name: 'Seaside Hotel',
  hotel_address: '12 Ocean Road',
  hotel_city: 'Mumbai',
  hotel_description: 'Near the beach',
}
const executed = []
const uploadedImages = []
let nextHotelId = 3

const pool = {
  async execute(sql, params = []) {
    const statement = sql.replace(/\s+/g, ' ').trim()
    executed.push({ statement, params })

    if (statement.includes('COUNT(*) AS total FROM hotels h')) {
      return [[{ total: hotels.length }]]
    }
    if (statement.startsWith('SELECT h.id, h.owner_id')) {
      const limit = params[params.length - 2]
      const offset = params[params.length - 1]
      return [hotels.slice(offset, offset + limit)]
    }
    if (statement.startsWith('SELECT id, owner_id, name, address, city, description FROM hotels')) {
      if (statement.includes('WHERE owner_id = ?')) {
        return [hotels.filter((hotel) => hotel.owner_id === Number(params[0]))]
      }
      return [hotels.filter((hotel) => hotel.id === Number(params[0]))]
    }
    if (statement.startsWith('INSERT INTO hotels')) {
      const [ownerId, name, address, city, description] = params
      const created = { id: nextHotelId++, owner_id: ownerId, name, address, city, description }
      hotels.push(created)
      return [{ insertId: created.id }]
    }
    if (statement.startsWith('UPDATE hotels SET')) {
      return [{ affectedRows: 1 }]
    }
    if (statement.includes('COUNT(*) AS total') && statement.includes('FROM rooms r')) {
      return [[{ total: 1 }]]
    }
    if (statement.startsWith('SELECT r.id')) {
      if (statement.includes('WHERE r.id = ?')) {
        return [Number(params[0]) === room.id ? [{ ...room }] : []]
      }
      return [[{ ...room }]]
    }
    if (statement === 'SELECT id, owner_id FROM hotels WHERE id = ?') {
      const found = hotels.find((hotel) => hotel.id === Number(params[0]))
      return [found ? [{ id: found.id, owner_id: found.owner_id }] : []]
    }
    if (statement.startsWith('INSERT INTO rooms')) {
      return [{ insertId: room.id }]
    }
    if (statement.startsWith('SELECT COUNT(*) AS total FROM bookings WHERE room_id = ?')) {
      return [[{ total: 0 }]]
    }
    if (statement.startsWith('UPDATE rooms SET')) {
      return [{ affectedRows: 1 }]
    }
    if (statement.startsWith('DELETE FROM rooms WHERE id = ?')) {
      return [{ affectedRows: 1 }]
    }
    throw new Error(`Unexpected SQL: ${statement}`)
  },
}

const app = express()
app.set('query parser', 'extended')
app.use(express.json())
const hotelController = createHotelController(pool)
const roomController = createRoomController(pool, async (buffer) => {
  uploadedImages.push(buffer)
  return 'https://example.com/uploaded.jpg'
})
app.use('/api/hotels', createHotelRouter(hotelController))
app.use('/api/owner/hotels', createOwnerHotelRouter(hotelController))
app.use('/api/rooms', createRoomRouter(roomController))
app.use('/api/owner/rooms', createOwnerRoomRouter(roomController))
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

function token(role, id) {
  return jwt.sign({ role }, process.env.JWT_SECRET, { subject: String(id) })
}

async function request(path, options = {}) {
  const headers = { ...options.headers }
  if (!(options.body instanceof FormData)) {
    headers['content-type'] = headers['content-type'] || 'application/json'
  }
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  })
  return { status: response.status, body: await response.json() }
}

test('lists public hotels with the documented pagination shape', async () => {
  const response = await request('/api/hotels?page=1&limit=1')

  assert.equal(response.status, 200)
  assert.equal(response.body.success, true)
  assert.equal(response.body.data.hotels.length, 1)
  assert.deepEqual(response.body.data.pagination, {
    page: 1,
    limit: 1,
    total: 2,
    total_pages: 2,
  })
})

test('lists only hotels belonging to the authenticated owner', async () => {
  const response = await request('/api/owner/hotels', {
    headers: { authorization: `Bearer ${token('owner', 7)}` },
  })

  assert.equal(response.status, 200)
  assert.deepEqual(response.body.data.hotels.map((hotel) => hotel.id), [1])
})

test('lists public rooms with nested hotel data and availability filters', async () => {
  executed.length = 0
  const response = await request(
    '/api/rooms?city=Mumbai&capacity=2&facilities=wifi&check_in=2027-01-10&check_out=2027-01-12',
  )

  assert.equal(response.status, 200)
  assert.equal(response.body.data.rooms[0].hotel.name, 'Seaside Hotel')
  assert.equal(response.body.data.rooms[0].price_per_night, 3500)
  assert.ok(executed.some((entry) => entry.statement.includes('NOT EXISTS')))
  assert.ok(executed.some((entry) => entry.statement.includes('JSON_CONTAINS')))
})

test('requires both valid date filters when searching room availability', async () => {
  const response = await request('/api/rooms?check_in=2027-01-10')

  assert.equal(response.status, 400)
  assert.equal(response.body.error.code, 'VALIDATION_ERROR')
})

test('creates an owner hotel using the authenticated ID, not body owner_id', async () => {
  const response = await request('/api/owner/hotels', {
    method: 'POST',
    headers: { authorization: `Bearer ${token('owner', 7)}` },
    body: JSON.stringify({
      owner_id: 99,
      name: 'New Hotel',
      address: '1 Main Street',
      city: 'Mumbai',
      description: 'A new property',
    }),
  })

  assert.equal(response.status, 201)
  assert.equal(response.body.data.hotel.owner_id, 7)
  const insert = executed.find((entry) => entry.statement.startsWith('INSERT INTO hotels'))
  assert.equal(insert.params[0], 7)
})

test('prevents an owner from updating another owner hotel or room', async () => {
  const hotelResponse = await request('/api/owner/hotels/2', {
    method: 'PUT',
    headers: { authorization: `Bearer ${token('owner', 7)}` },
    body: JSON.stringify({ city: 'Somewhere else' }),
  })
  const roomResponse = await request('/api/rooms/10', {
    method: 'PUT',
    headers: { authorization: `Bearer ${token('owner', 9)}` },
    body: JSON.stringify({ name: 'Tampered room' }),
  })

  assert.equal(hotelResponse.status, 403)
  assert.equal(roomResponse.status, 403)
  assert.equal(executed.some((entry) => entry.statement.startsWith('UPDATE hotels SET')), false)
  assert.equal(executed.some((entry) => entry.statement.startsWith('UPDATE rooms SET')), false)
})

test('creates and updates rooms only through the authenticated owner account', async () => {
  const createResponse = await request('/api/rooms', {
    method: 'POST',
    headers: { authorization: `Bearer ${token('owner', 7)}` },
    body: JSON.stringify({
      hotel_id: 1,
      owner_id: 9,
      name: 'Garden Suite',
      type: 'suite',
      price_per_night: 4200,
      capacity: 3,
      facilities: ['wifi', 'tv'],
      is_available: true,
    }),
  })

  assert.equal(createResponse.status, 201)
  assert.equal(createResponse.body.data.room.hotel_id, 1)
  assert.equal(createResponse.body.data.room.facilities[1], 'tv')
  const insert = executed.filter((entry) => entry.statement.startsWith('INSERT INTO rooms')).pop()
  assert.equal(insert.params[0], 1)
  assert.equal(insert.params[5], '["wifi","tv"]')

  const updateResponse = await request('/api/rooms/10', {
    method: 'PUT',
    headers: { authorization: `Bearer ${token('owner', 7)}` },
    body: JSON.stringify({ is_available: false }),
  })
  assert.equal(updateResponse.status, 200)
  assert.ok(executed.some((entry) => entry.statement.startsWith('UPDATE rooms SET')))
})

test('parses multipart room fields and uploads images through the injected provider', async () => {
  const form = new FormData()
  form.append('hotel_id', '1')
  form.append('name', 'Uploaded Suite')
  form.append('type', 'suite')
  form.append('price_per_night', '4200')
  form.append('capacity', '3')
  form.append('facilities', JSON.stringify(['wifi', 'tv']))
  form.append('is_available', 'true')
  form.append('image', new Blob(['fake image bytes'], { type: 'image/png' }), 'room.png')

  const response = await request('/api/rooms', {
    method: 'POST',
    headers: { authorization: `Bearer ${token('owner', 7)}` },
    body: form,
  })

  assert.equal(response.status, 201)
  assert.equal(uploadedImages.length, 1)
  const insert = executed.filter((entry) => entry.statement.startsWith('INSERT INTO rooms')).pop()
  assert.equal(insert.params[5], '["wifi","tv"]')
  assert.equal(insert.params[6], 'https://example.com/uploaded.jpg')
})

test('deletes an owned room only when it has no bookings', async () => {
  const response = await request('/api/rooms/10', {
    method: 'DELETE',
    headers: { authorization: `Bearer ${token('owner', 7)}` },
  })

  assert.equal(response.status, 200)
  assert.deepEqual(response.body.data, {
    message: 'Room deleted successfully',
    deleted_room_id: 10,
  })
})

test('rejects customer access to owner room management', async () => {
  const response = await request('/api/owner/rooms', {
    headers: { authorization: `Bearer ${token('customer', 1)}` },
  })

  assert.equal(response.status, 403)
  assert.equal(response.body.error.code, 'FORBIDDEN')
})
