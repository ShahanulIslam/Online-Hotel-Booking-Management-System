import multer from 'multer'
import { createHttpError } from '../utils/httpError.js'

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      callback(createHttpError(422, 'VALIDATION_ERROR', 'Image must be JPEG, PNG, or WebP'))
      return
    }

    callback(null, true)
  },
})

export function receiveRoomImage(req, res, next) {
  imageUpload.single('image')(req, res, (error) => {
    if (!error) {
      next()
      return
    }

    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE'
      next(createHttpError(
        tooLarge ? 413 : 400,
        tooLarge ? 'FILE_TOO_LARGE' : 'VALIDATION_ERROR',
        tooLarge ? 'Room image must be 5 MB or smaller' : 'Invalid room image upload',
      ))
      return
    }

    next(error)
  })
}

export function normalizeRoomFacilities(req, res, next) {
  const value = req.body?.facilities
  if (typeof value !== 'string') {
    next()
    return
  }

  try {
    const parsed = JSON.parse(value)
    if (!Array.isArray(parsed)) {
      next(createHttpError(400, 'VALIDATION_ERROR', 'Facilities must be an array'))
      return
    }
    req.body.facilities = parsed
  } catch {
    req.body.facilities = value.split(',').map((item) => item.trim()).filter(Boolean)
  }

  next()
}
