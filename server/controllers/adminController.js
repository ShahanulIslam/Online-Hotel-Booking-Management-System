import { createHttpError } from '../utils/httpError.js'

const ADMIN_BOOKING_SELECT = `
  SELECT b.id, b.user_id, b.room_id, b.check_in, b.check_out,
         b.total_price, b.status, b.created_at,
         u.id AS customer_id, u.name AS customer_name, u.email AS customer_email,
         r.id AS nested_room_id, r.name AS room_name,
         h.id AS nested_hotel_id, h.name AS hotel_name, h.city AS hotel_city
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

export function createAdminController(pool) {
  async function stats(req, res, next) {
    try {
      const [rows] = await pool.execute(
        `SELECT
           (SELECT COUNT(*) FROM bookings) AS total_bookings,
           (SELECT COUNT(*) FROM bookings WHERE status = 'pending') AS pending_bookings,
           (SELECT COUNT(*) FROM bookings WHERE status = 'confirmed') AS confirmed_bookings,
           (SELECT COUNT(*) FROM bookings WHERE status = 'cancelled') AS cancelled_bookings,
           (SELECT COALESCE(SUM(total_price), 0)
            FROM bookings WHERE status = 'confirmed') AS confirmed_revenue`,
      )

      const row = rows[0]
      res.status(200).json({
        success: true,
        data: {
          stats: {
            total_bookings: Number(row.total_bookings),
            pending_bookings: Number(row.pending_bookings),
            confirmed_bookings: Number(row.confirmed_bookings),
            cancelled_bookings: Number(row.cancelled_bookings),
            confirmed_revenue: Number(row.confirmed_revenue),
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
      const statusClause = status === 'all' ? '' : ' WHERE b.status = ?'
      const values = status === 'all' ? [] : [status]

      const [rows] = await pool.execute(
        `${ADMIN_BOOKING_SELECT}${statusClause}
         ORDER BY b.created_at DESC, b.id DESC`,
        values,
      )

      res.status(200).json({
        success: true,
        data: { bookings: rows.map(formatBooking) },
      })
    } catch (error) {
      next(error)
    }
  }

  async function getBooking(req, res, next) {
    try {
      const [rows] = await pool.execute(
        `${ADMIN_BOOKING_SELECT} WHERE b.id = ?`,
        [req.params.id],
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

  return { stats, listBookings, getBooking }
}
