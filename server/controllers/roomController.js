import { createHttpError } from '../utils/httpError.js'
import { uploadRoomImage } from '../utils/cloudinary.js'
import { formatOwnerRoom, formatRoom } from '../utils/hotelRoomFormatters.js'

const ROOM_SELECT = `
  SELECT r.id, r.hotel_id, r.name, r.type, r.price_per_night, r.capacity,
         r.facilities, r.image_url, r.is_available,
         h.id AS related_hotel_id, h.owner_id AS related_owner_id,
         h.name AS hotel_name,
         h.address AS hotel_address, h.city AS hotel_city,
         h.description AS hotel_description
  FROM rooms r
  JOIN hotels h ON h.id = r.hotel_id
`

function getPagination(query) {
  const page = Number(query.page) || 1
  const limit = Number(query.limit) || 12
  return { page, limit, offset: (page - 1) * limit }
}

function requestedFacilities(query) {
  const value = query.facilities
  const entries = Array.isArray(value) ? value : value ? [value] : []
  return entries.flatMap((entry) => String(entry).split(','))
    .map((facility) => facility.trim())
    .filter(Boolean)
}

function asBoolean(value) {
  return value === true || value === 'true' || value === 1 || value === '1'
}

export function createRoomController(pool, imageUploader = uploadRoomImage) {
  async function findRoom(roomId) {
    const [rows] = await pool.execute(
      `${ROOM_SELECT} WHERE r.id = ?`,
      [roomId],
    )
    return rows[0]
  }

  async function verifyOwnedHotel(hotelId, ownerId) {
    const [rows] = await pool.execute(
      'SELECT id, owner_id FROM hotels WHERE id = ?',
      [hotelId],
    )

    if (rows.length === 0) {
      throw createHttpError(404, 'HOTEL_NOT_FOUND', 'Hotel not found')
    }
    if (Number(rows[0].owner_id) !== ownerId) {
      throw createHttpError(403, 'FORBIDDEN', 'You can only manage rooms in hotels you own')
    }
  }

  async function listPublic(req, res, next) {
    try {
      const { page, limit, offset } = getPagination(req.query)
      const conditions = ['r.is_available = 1']
      const values = []
      const keyword = req.query.keyword?.trim()
      const city = req.query.city?.trim()

      if (keyword) {
        conditions.push('(r.name LIKE ? OR h.name LIKE ? OR h.city LIKE ?)')
        const pattern = `%${keyword}%`
        values.push(pattern, pattern, pattern)
      }
      if (city) {
        conditions.push('h.city LIKE ?')
        values.push(`%${city}%`)
      }
      if (req.query.hotel_id !== undefined) {
        conditions.push('r.hotel_id = ?')
        values.push(Number(req.query.hotel_id))
      }
      if (req.query.minPrice !== undefined) {
        conditions.push('r.price_per_night >= ?')
        values.push(Number(req.query.minPrice))
      }
      if (req.query.maxPrice !== undefined) {
        conditions.push('r.price_per_night <= ?')
        values.push(Number(req.query.maxPrice))
      }
      if (req.query.capacity !== undefined) {
        conditions.push('r.capacity >= ?')
        values.push(Number(req.query.capacity))
      }
      for (const facility of requestedFacilities(req.query)) {
        conditions.push('JSON_CONTAINS(r.facilities, JSON_QUOTE(?))')
        values.push(facility)
      }
      if (req.query.check_in && req.query.check_out) {
        conditions.push(`NOT EXISTS (
          SELECT 1
          FROM bookings b
          WHERE b.room_id = r.id
            AND b.status = 'confirmed'
            AND b.check_in < ?
            AND b.check_out > ?
        )`)
        values.push(req.query.check_out, req.query.check_in)
      }

      const where = `WHERE ${conditions.join(' AND ')}`
      const [countRows] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM rooms r
         JOIN hotels h ON h.id = r.hotel_id
         ${where}`,
        values,
      )

      const sortOrder = req.query.sort === 'price_asc'
        ? 'r.price_per_night ASC, r.id ASC'
        : req.query.sort === 'price_desc'
          ? 'r.price_per_night DESC, r.id DESC'
          : 'r.created_at DESC, r.id DESC'
      const [rows] = await pool.execute(
        `${ROOM_SELECT}
         ${where}
         ORDER BY ${sortOrder}
         LIMIT ? OFFSET ?`,
        [...values, limit, offset],
      )

      const total = Number(countRows[0]?.total || 0)
      res.status(200).json({
        success: true,
        data: {
          rooms: rows.map(formatRoom),
          pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
        },
      })
    } catch (error) {
      next(error)
    }
  }

  async function getPublicById(req, res, next) {
    try {
      const row = await findRoom(req.params.id)
      if (!row) {
        next(createHttpError(404, 'ROOM_NOT_FOUND', 'Room not found'))
        return
      }

      res.status(200).json({ success: true, data: { room: formatRoom(row) } })
    } catch (error) {
      next(error)
    }
  }

  async function listOwnerRooms(req, res, next) {
    try {
      const conditions = ['h.owner_id = ?']
      const values = [req.user.id]

      if (req.query.hotel_id !== undefined) {
        await verifyOwnedHotel(Number(req.query.hotel_id), req.user.id)
        conditions.push('r.hotel_id = ?')
        values.push(Number(req.query.hotel_id))
      }

      const [rows] = await pool.execute(
        `${ROOM_SELECT}
         WHERE ${conditions.join(' AND ')}
         ORDER BY r.created_at DESC, r.id DESC`,
        values,
      )

      res.status(200).json({ success: true, data: { rooms: rows.map(formatOwnerRoom) } })
    } catch (error) {
      next(error)
    }
  }

  async function create(req, res, next) {
    try {
      const hotelId = Number(req.body.hotel_id)
      await verifyOwnedHotel(hotelId, req.user.id)

      let imageUrl = req.body.image_url || null
      if (req.file) imageUrl = await imageUploader(req.file.buffer)

      const facilities = JSON.stringify(req.body.facilities || [])
      const isAvailable = req.body.is_available === undefined
        ? true
        : asBoolean(req.body.is_available)
      const [result] = await pool.execute(
        `INSERT INTO rooms
           (hotel_id, name, type, price_per_night, capacity, facilities, image_url, is_available)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          hotelId,
          req.body.name,
          req.body.type,
          Number(req.body.price_per_night),
          Number(req.body.capacity),
          facilities,
          imageUrl,
          isAvailable,
        ],
      )
      const row = await findRoom(result.insertId)

      res.status(201).json({ success: true, data: { room: formatOwnerRoom(row) } })
    } catch (error) {
      next(error)
    }
  }

  async function update(req, res, next) {
    try {
      const existing = await findRoom(req.params.id)
      if (!existing) {
        next(createHttpError(404, 'ROOM_NOT_FOUND', 'Room not found'))
        return
      }
      if (Number(existing.related_owner_id ?? existing.owner_id) !== req.user.id) {
        next(createHttpError(403, 'FORBIDDEN', 'You do not own this room'))
        return
      }

      const updates = []
      const values = []
      const fields = {
        hotel_id: (value) => Number(value),
        name: (value) => value,
        type: (value) => value,
        price_per_night: (value) => Number(value),
        capacity: (value) => Number(value),
        facilities: (value) => JSON.stringify(value),
        is_available: (value) => asBoolean(value),
        image_url: (value) => value || null,
      }

      for (const [field, normalize] of Object.entries(fields)) {
        if (field === 'image_url' && req.file) continue
        if (req.body[field] !== undefined) {
          updates.push(`${field} = ?`)
          values.push(normalize(req.body[field]))
        }
      }
      if (req.file) {
        updates.push('image_url = ?')
        values.push(await imageUploader(req.file.buffer))
      }
      if (updates.length === 0) {
        next(createHttpError(400, 'VALIDATION_ERROR', 'At least one room field must be supplied'))
        return
      }

      const nextHotelId = req.body.hotel_id === undefined
        ? Number(existing.hotel_id)
        : Number(req.body.hotel_id)
      await verifyOwnedHotel(nextHotelId, req.user.id)

      await pool.execute(
        `UPDATE rooms
         SET ${updates.join(', ')}
         WHERE id = ?`,
        [...values, req.params.id],
      )
      const row = await findRoom(req.params.id)

      res.status(200).json({ success: true, data: { room: formatOwnerRoom(row) } })
    } catch (error) {
      next(error)
    }
  }

  async function remove(req, res, next) {
    try {
      const existing = await findRoom(req.params.id)
      if (!existing) {
        next(createHttpError(404, 'ROOM_NOT_FOUND', 'Room not found'))
        return
      }
      if (Number(existing.related_owner_id ?? existing.owner_id) !== req.user.id) {
        next(createHttpError(403, 'FORBIDDEN', 'You do not own this room'))
        return
      }

      const [bookingRows] = await pool.execute(
        'SELECT COUNT(*) AS total FROM bookings WHERE room_id = ?',
        [req.params.id],
      )
      if (Number(bookingRows[0]?.total || 0) > 0) {
        next(createHttpError(
          409,
          'ROOM_HAS_BOOKINGS',
          'A room with existing bookings cannot be deleted',
        ))
        return
      }

      try {
        await pool.execute('DELETE FROM rooms WHERE id = ?', [req.params.id])
      } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
          next(createHttpError(
            409,
            'ROOM_HAS_BOOKINGS',
            'A room with existing bookings cannot be deleted',
          ))
          return
        }
        throw error
      }

      res.status(200).json({
        success: true,
        data: { message: 'Room deleted successfully', deleted_room_id: Number(req.params.id) },
      })
    } catch (error) {
      next(error)
    }
  }

  return { listPublic, getPublicById, listOwnerRooms, create, update, remove }
}
