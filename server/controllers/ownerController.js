import { createHttpError } from '../utils/httpError.js'

const OWNER_BOOKING_SELECT = `
  SELECT b.id, b.user_id, b.room_id, b.check_in, b.check_out,
         b.total_price, b.status, b.created_at,
         u.id AS customer_id, u.name AS customer_name, u.email AS customer_email,
         r.id AS nested_room_id, r.name AS room_name,
         h.id AS nested_hotel_id, h.name AS hotel_name, h.city AS hotel_city,
         h.owner_id AS owner_id
  FROM bookings b
  JOIN users u ON u.id = b.user_id
  JOIN rooms r ON r.id = b.room_id
  JOIN hotels h ON h.id = r.hotel_id
`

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

function formatBookingCore(row) {
  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    room_id: Number(row.room_id),
    check_in: dateOnly(row.check_in),
    check_out: dateOnly(row.check_out),
    total_price: Number(row.total_price),
    status: row.status,
    created_at: timestamp(row.created_at),
  }
}

function formatOwnerBooking(row) {
  return {
    ...formatBookingCore(row),
    customer: {
      id: Number(row.customer_id),
      name: row.customer_name,
      email: row.customer_email,
    },
    room: {
      id: Number(row.nested_room_id),
      name: row.room_name,
      hotel: {
        id: Number(row.nested_hotel_id),
        name: row.hotel_name,
        city: row.hotel_city,
      },
    },
  }
}

function isAvailable(value) {
  return value === true || value === 1 || value === '1' || value === 'true'
}

function monthRange(value) {
  const date = new Date(value)
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1))
  return {
    today: date.toISOString().slice(0, 10),
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  }
}

export function createOwnerController(pool, now = () => Date.now()) {
  async function stats(req, res, next) {
    try {
      const range = monthRange(now())
      const [rows] = await pool.execute(
        `SELECT
           (SELECT COUNT(*)
            FROM rooms r
            JOIN hotels h ON h.id = r.hotel_id
            WHERE h.owner_id = ?) AS total_rooms,
           (SELECT COUNT(*)
            FROM bookings b
            JOIN rooms r ON r.id = b.room_id
            JOIN hotels h ON h.id = r.hotel_id
            WHERE h.owner_id = ?) AS total_bookings,
           (SELECT COUNT(*)
            FROM bookings b
            JOIN rooms r ON r.id = b.room_id
            JOIN hotels h ON h.id = r.hotel_id
            WHERE h.owner_id = ? AND b.status = 'pending') AS pending_bookings,
           (SELECT COUNT(*)
            FROM bookings b
            JOIN rooms r ON r.id = b.room_id
            JOIN hotels h ON h.id = r.hotel_id
            WHERE h.owner_id = ? AND b.status = 'confirmed') AS confirmed_bookings,
           (SELECT COUNT(*)
            FROM bookings b
            JOIN rooms r ON r.id = b.room_id
            JOIN hotels h ON h.id = r.hotel_id
            WHERE h.owner_id = ? AND b.status = 'cancelled') AS cancelled_bookings,
           (SELECT COUNT(*)
            FROM bookings b
            JOIN rooms r ON r.id = b.room_id
            JOIN hotels h ON h.id = r.hotel_id
            WHERE h.owner_id = ?
              AND b.status = 'confirmed'
              AND b.check_in >= ?) AS upcoming_checkins,
           (SELECT COALESCE(SUM(b.total_price), 0)
            FROM bookings b
            JOIN rooms r ON r.id = b.room_id
            JOIN hotels h ON h.id = r.hotel_id
            WHERE h.owner_id = ?
              AND b.status = 'confirmed'
              AND b.check_in >= ?
              AND b.check_in < ?) AS monthly_revenue`,
        [
          req.user.id,
          req.user.id,
          req.user.id,
          req.user.id,
          req.user.id,
          req.user.id,
          range.today,
          req.user.id,
          range.start,
          range.end,
        ],
      )

      const row = rows[0]
      res.status(200).json({
        success: true,
        data: {
          stats: {
            total_rooms: Number(row.total_rooms),
            total_bookings: Number(row.total_bookings),
            pending_bookings: Number(row.pending_bookings),
            confirmed_bookings: Number(row.confirmed_bookings),
            cancelled_bookings: Number(row.cancelled_bookings),
            upcoming_checkins: Number(row.upcoming_checkins),
            monthly_revenue: Number(row.monthly_revenue),
          },
        },
      })
    } catch (error) {
      next(error)
    }
  }

  async function listBookings(req, res, next) {
    try {
      const status = req.query.status || 'all'
      const statusClause = status === 'all' ? '' : ' AND b.status = ?'
      const values = [req.user.id]
      if (status !== 'all') values.push(status)

      const [rows] = await pool.execute(
        `${OWNER_BOOKING_SELECT}
         WHERE h.owner_id = ?${statusClause}
         ORDER BY b.created_at DESC, b.id DESC`,
        values,
      )

      res.status(200).json({
        success: true,
        data: { bookings: rows.map(formatOwnerBooking) },
      })
    } catch (error) {
      next(error)
    }
  }

  async function getBooking(req, res, next) {
    try {
      const [rows] = await pool.execute(
        `${OWNER_BOOKING_SELECT}
         WHERE b.id = ?`,
        [req.params.id],
      )

      if (rows.length === 0) {
        next(createHttpError(404, 'BOOKING_NOT_FOUND', 'Booking not found'))
        return
      }
      if (Number(rows[0].owner_id) !== req.user.id) {
        next(createHttpError(403, 'FORBIDDEN', 'You do not own this booking'))
        return
      }

      res.status(200).json({
        success: true,
        data: { booking: formatOwnerBooking(rows[0]) },
      })
    } catch (error) {
      next(error)
    }
  }

  async function findOwnedBooking(connection, bookingId) {
    const [rows] = await connection.execute(
      `SELECT b.id, b.user_id, b.room_id, b.check_in, b.check_out,
              b.total_price, b.status, b.created_at,
              h.owner_id
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       JOIN hotels h ON h.id = r.hotel_id
       WHERE b.id = ?
       FOR UPDATE`,
      [bookingId],
    )

    return rows[0]
  }

  async function confirm(req, res, next) {
    let connection
    let transactionStarted = false
    try {
      connection = await pool.getConnection()
      await connection.beginTransaction()
      transactionStarted = true

      const booking = await findOwnedBooking(connection, req.params.id)
      if (!booking) {
        throw createHttpError(404, 'BOOKING_NOT_FOUND', 'Booking not found')
      }
      if (Number(booking.owner_id) !== req.user.id) {
        throw createHttpError(403, 'FORBIDDEN', 'You do not own this booking')
      }
      if (booking.status !== 'pending') {
        throw createHttpError(
          409,
          'BOOKING_STATUS_INVALID',
          'Only pending bookings can be confirmed',
        )
      }

      const [roomRows] = await connection.execute(
        `SELECT id, is_available
         FROM rooms
         WHERE id = ?
         FOR UPDATE`,
        [booking.room_id],
      )
      if (roomRows.length === 0) {
        throw createHttpError(404, 'ROOM_NOT_FOUND', 'Room not found')
      }
      if (!isAvailable(roomRows[0].is_available)) {
        throw createHttpError(409, 'ROOM_NOT_AVAILABLE', 'The room is not available')
      }

      const [overlapRows] = await connection.execute(
        `SELECT id
         FROM bookings
         WHERE room_id = ?
           AND id <> ?
           AND status IN ('pending', 'confirmed')
           AND check_in < ?
           AND check_out > ?
         LIMIT 1`,
        [booking.room_id, booking.id, booking.check_out, booking.check_in],
      )
      if (overlapRows.length > 0) {
        throw createHttpError(
          409,
          'BOOKING_OVERLAP',
          'Cannot confirm: another pending or confirmed booking overlaps these dates',
        )
      }

      await connection.execute(
        `UPDATE bookings
         SET status = 'confirmed'
         WHERE id = ? AND status = 'pending'`,
        [booking.id],
      )
      const [updatedRows] = await connection.execute(
        `${OWNER_BOOKING_SELECT} WHERE b.id = ?`,
        [booking.id],
      )

      await connection.commit()
      transactionStarted = false
      res.status(200).json({
        success: true,
        data: { booking: formatBookingCore(updatedRows[0]) },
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

  async function reject(req, res, next) {
    let connection
    let transactionStarted = false
    try {
      connection = await pool.getConnection()
      await connection.beginTransaction()
      transactionStarted = true

      const booking = await findOwnedBooking(connection, req.params.id)
      if (!booking) {
        throw createHttpError(404, 'BOOKING_NOT_FOUND', 'Booking not found')
      }
      if (Number(booking.owner_id) !== req.user.id) {
        throw createHttpError(403, 'FORBIDDEN', 'You do not own this booking')
      }
      if (booking.status !== 'pending') {
        throw createHttpError(
          409,
          'BOOKING_STATUS_INVALID',
          'Only pending bookings can be rejected',
        )
      }

      await connection.execute(
        `UPDATE bookings
         SET status = 'cancelled'
         WHERE id = ? AND status = 'pending'`,
        [booking.id],
      )
      const [updatedRows] = await connection.execute(
        `${OWNER_BOOKING_SELECT} WHERE b.id = ?`,
        [booking.id],
      )

      await connection.commit()
      transactionStarted = false
      res.status(200).json({
        success: true,
        data: { booking: formatBookingCore(updatedRows[0]) },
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

  return { stats, listBookings, getBooking, confirm, reject }
}
