import { createHttpError } from '../utils/httpError.js'

const BOOKING_SELECT = `
  SELECT b.id, b.user_id, b.room_id, b.check_in, b.check_out, b.total_price,
         b.status, b.created_at,
         r.id AS nested_room_id, r.name AS room_name, r.type AS room_type,
         r.price_per_night AS room_price_per_night, r.image_url AS room_image_url,
         h.id AS nested_hotel_id, h.name AS hotel_name, h.city AS hotel_city
  FROM bookings b
  JOIN rooms r ON r.id = b.room_id
  JOIN hotels h ON h.id = r.hotel_id
`

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000

function dateOnly(value) {
  if (value instanceof Date) {
    const year = value.getFullYear()
    const month = String(value.getMonth() + 1).padStart(2, '0')
    const day = String(value.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  return String(value).slice(0, 10)
}

function timestamp(value) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

function formatBooking(row) {
  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    room_id: Number(row.room_id),
    check_in: dateOnly(row.check_in),
    check_out: dateOnly(row.check_out),
    total_price: Number(row.total_price),
    status: row.status,
    created_at: timestamp(row.created_at),
    room: {
      id: Number(row.nested_room_id),
      name: row.room_name,
      type: row.room_type,
      price_per_night: Number(row.room_price_per_night),
      image_url: row.room_image_url,
      hotel: {
        id: Number(row.nested_hotel_id),
        name: row.hotel_name,
        city: row.hotel_city,
      },
    },
  }
}

function nightsBetween(checkIn, checkOut) {
  const [inYear, inMonth, inDay] = checkIn.split('-').map(Number)
  const [outYear, outMonth, outDay] = checkOut.split('-').map(Number)
  return (Date.UTC(outYear, outMonth - 1, outDay) - Date.UTC(inYear, inMonth - 1, inDay))
    / DAY_IN_MILLISECONDS
}

function calculateTotalPrice(pricePerNight, nights) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(pricePerNight))
  if (!match) {
    throw new Error('Room price is not a valid decimal amount')
  }

  const cents = BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0') || '0')
  const totalCents = cents * BigInt(nights)
  const units = totalCents / 100n
  const fraction = String(totalCents % 100n).padStart(2, '0')
  return `${units}.${fraction}`
}

function isAvailable(value) {
  return value === true || value === 1 || value === '1' || value === 'true'
}

export function createBookingController(pool, now = () => Date.now()) {
  async function create(req, res, next) {
    const { room_id: roomId, check_in: checkIn, check_out: checkOut } = req.body
    if (checkOut <= checkIn) {
      next(createHttpError(422, 'VALIDATION_ERROR', 'Check-out must be after check-in'))
      return
    }

    const today = new Date(now()).toISOString().slice(0, 10)
    if (checkIn < today) {
      next(createHttpError(422, 'VALIDATION_ERROR', 'Check-in cannot be in the past'))
      return
    }

    const nights = nightsBetween(checkIn, checkOut)
    if (!Number.isInteger(nights) || nights < 1) {
      next(createHttpError(422, 'VALIDATION_ERROR', 'Booking dates are invalid'))
      return
    }

    let connection
    let transactionStarted = false
    try {
      connection = await pool.getConnection()
      await connection.beginTransaction()
      transactionStarted = true

      const [roomRows] = await connection.execute(
        `SELECT id, price_per_night, is_available
         FROM rooms
         WHERE id = ?
         FOR UPDATE`,
        [roomId],
      )
      const room = roomRows[0]
      if (!room) {
        throw createHttpError(404, 'ROOM_NOT_FOUND', 'Room not found')
      }
      if (!isAvailable(room.is_available)) {
        throw createHttpError(409, 'ROOM_NOT_AVAILABLE', 'The selected room is not available')
      }

      const [overlappingRows] = await connection.execute(
        `SELECT id
         FROM bookings
         WHERE room_id = ?
           AND status = 'confirmed'
           AND check_in < ?
           AND check_out > ?
         LIMIT 1`,
        [roomId, checkOut, checkIn],
      )
      if (overlappingRows.length > 0) {
        throw createHttpError(
          409,
          'BOOKING_OVERLAP',
          'This room is already confirmed for the selected dates',
        )
      }

      const totalPrice = calculateTotalPrice(room.price_per_night, nights)
      const [result] = await connection.execute(
        `INSERT INTO bookings (user_id, room_id, check_in, check_out, total_price, status)
         VALUES (?, ?, ?, ?, ?, 'pending')`,
        [req.user.id, roomId, checkIn, checkOut, totalPrice],
      )
      const [bookingRows] = await connection.execute(
        `${BOOKING_SELECT} WHERE b.id = ? AND b.user_id = ?`,
        [result.insertId, req.user.id],
      )

      await connection.commit()
      transactionStarted = false
      res.status(201).json({
        success: true,
        data: { booking: formatBooking(bookingRows[0]) },
      })
    } catch (error) {
      if (connection && transactionStarted) {
        try {
          await connection.rollback()
        } catch (rollbackError) {
          next(rollbackError)
          return
        }
      }
      next(error)
    } finally {
      connection?.release()
    }
  }

  async function listMine(req, res, next) {
    try {
      const [rows] = await pool.execute(
        `${BOOKING_SELECT}
         WHERE b.user_id = ?
         ORDER BY b.created_at DESC, b.id DESC`,
        [req.user.id],
      )

      res.status(200).json({
        success: true,
        data: { bookings: rows.map(formatBooking) },
      })
    } catch (error) {
      next(error)
    }
  }

  async function getMineById(req, res, next) {
    try {
      const [rows] = await pool.execute(
        `${BOOKING_SELECT}
         WHERE b.id = ? AND b.user_id = ?`,
        [req.params.id, req.user.id],
      )
      if (rows.length === 0) {
        next(createHttpError(404, 'BOOKING_NOT_FOUND', 'Booking not found'))
        return
      }

      res.status(200).json({
        success: true,
        data: { booking: formatBooking(rows[0]) },
      })
    } catch (error) {
      next(error)
    }
  }

  async function cancel(req, res, next) {
    let connection
    let transactionStarted = false
    try {
      connection = await pool.getConnection()
      await connection.beginTransaction()
      transactionStarted = true

      const [bookingRows] = await connection.execute(
        `SELECT id, user_id, room_id, check_in, check_out, total_price, status, created_at
         FROM bookings
         WHERE id = ?
         FOR UPDATE`,
        [req.params.id],
      )
      const booking = bookingRows[0]
      if (!booking || Number(booking.user_id) !== req.user.id) {
        throw createHttpError(404, 'BOOKING_NOT_FOUND', 'Booking not found')
      }
      if (!['pending', 'confirmed'].includes(booking.status)) {
        throw createHttpError(
          409,
          'BOOKING_STATUS_INVALID',
          'Only pending or confirmed bookings can be cancelled',
        )
      }

      const checkInTime = Date.parse(`${dateOnly(booking.check_in)}T00:00:00.000Z`)
      if (checkInTime - now() <= DAY_IN_MILLISECONDS) {
        throw createHttpError(
          422,
          'CANCELLATION_NOT_ALLOWED',
          'A booking cannot be cancelled within 24 hours of check-in',
        )
      }

      await connection.execute(
        `UPDATE bookings
         SET status = 'cancelled'
         WHERE id = ? AND user_id = ?`,
        [req.params.id, req.user.id],
      )
      const [updatedRows] = await connection.execute(
        `${BOOKING_SELECT} WHERE b.id = ? AND b.user_id = ?`,
        [req.params.id, req.user.id],
      )

      await connection.commit()
      transactionStarted = false
      res.status(200).json({
        success: true,
        data: { booking: formatBooking(updatedRows[0]) },
      })
    } catch (error) {
      if (connection && transactionStarted) {
        try {
          await connection.rollback()
        } catch (rollbackError) {
          next(rollbackError)
          return
        }
      }
      next(error)
    } finally {
      connection?.release()
    }
  }

  return { create, listMine, getMineById, cancel }
}
