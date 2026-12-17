import { createHttpError } from '../utils/httpError.js'
import { formatHotel } from '../utils/hotelRoomFormatters.js'

function getPagination(query) {
  const page = Number(query.page) || 1
  const limit = Number(query.limit) || 12
  return { page, limit, offset: (page - 1) * limit }
}

export function createHotelController(pool) {
  async function listMine(req, res, next) {
    try {
      const [rows] = await pool.execute(
        `SELECT id, owner_id, name, address, city, description
         FROM hotels
         WHERE owner_id = ?
         ORDER BY created_at DESC, id DESC`,
        [req.user.id],
      )

      res.status(200).json({
        success: true,
        data: { hotels: rows.map(formatHotel) },
      })
    } catch (error) {
      next(error)
    }
  }

  async function listPublic(req, res, next) {
    try {
      const { page, limit, offset } = getPagination(req.query)
      const conditions = []
      const values = []

      if (req.query.city) {
        conditions.push('h.city LIKE ?')
        values.push(`%${req.query.city.trim()}%`)
      }
      if (req.query.keyword) {
        conditions.push('(h.name LIKE ? OR h.city LIKE ?)')
        values.push(`%${req.query.keyword.trim()}%`, `%${req.query.keyword.trim()}%`)
      }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
      const [countRows] = await pool.execute(
        `SELECT COUNT(*) AS total FROM hotels h ${where}`,
        values,
      )
      const [rows] = await pool.execute(
        `SELECT h.id, h.owner_id, h.name, h.address, h.city, h.description
         FROM hotels h
         ${where}
         ORDER BY h.created_at DESC, h.id DESC
         LIMIT ? OFFSET ?`,
        [...values, limit, offset],
      )

      res.status(200).json({
        success: true,
        data: {
          hotels: rows.map(formatHotel),
          pagination: {
            page,
            limit,
            total: Number(countRows[0]?.total || 0),
            total_pages: Math.ceil(Number(countRows[0]?.total || 0) / limit),
          },
        },
      })
    } catch (error) {
      next(error)
    }
  }

  async function getPublicById(req, res, next) {
    try {
      const [rows] = await pool.execute(
        `SELECT id, owner_id, name, address, city, description
         FROM hotels
         WHERE id = ?`,
        [req.params.id],
      )

      if (rows.length === 0) {
        next(createHttpError(404, 'HOTEL_NOT_FOUND', 'Hotel not found'))
        return
      }

      res.status(200).json({ success: true, data: { hotel: formatHotel(rows[0]) } })
    } catch (error) {
      next(error)
    }
  }

  async function create(req, res, next) {
    try {
      const [result] = await pool.execute(
        `INSERT INTO hotels (owner_id, name, address, city, description)
         VALUES (?, ?, ?, ?, ?)`,
        [
          req.user.id,
          req.body.name,
          req.body.address,
          req.body.city,
          req.body.description || '',
        ],
      )
      const [rows] = await pool.execute(
        `SELECT id, owner_id, name, address, city, description
         FROM hotels
         WHERE id = ?`,
        [result.insertId],
      )

      res.status(201).json({ success: true, data: { hotel: formatHotel(rows[0]) } })
    } catch (error) {
      next(error)
    }
  }

  async function update(req, res, next) {
    try {
      const [rows] = await pool.execute(
        `SELECT id, owner_id, name, address, city, description
         FROM hotels
         WHERE id = ?`,
        [req.params.id],
      )

      if (rows.length === 0) {
        next(createHttpError(404, 'HOTEL_NOT_FOUND', 'Hotel not found'))
        return
      }
      if (Number(rows[0].owner_id) !== req.user.id) {
        next(createHttpError(403, 'FORBIDDEN', 'You do not own this hotel'))
        return
      }

      const allowedFields = ['name', 'address', 'city', 'description']
      const updates = allowedFields.filter((field) => req.body[field] !== undefined)
      if (updates.length === 0) {
        next(createHttpError(400, 'VALIDATION_ERROR', 'At least one hotel field must be supplied'))
        return
      }

      await pool.execute(
        `UPDATE hotels
         SET ${updates.map((field) => `${field} = ?`).join(', ')}
         WHERE id = ? AND owner_id = ?`,
        [...updates.map((field) => req.body[field]), req.params.id, req.user.id],
      )
      const [updatedRows] = await pool.execute(
        `SELECT id, owner_id, name, address, city, description
         FROM hotels
         WHERE id = ? AND owner_id = ?`,
        [req.params.id, req.user.id],
      )

      res.status(200).json({
        success: true,
        data: { hotel: formatHotel(updatedRows[0]) },
      })
    } catch (error) {
      next(error)
    }
  }

  return { listPublic, getPublicById, listMine, create, update }
}
