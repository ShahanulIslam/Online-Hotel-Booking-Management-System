import { v2 as cloudinary } from 'cloudinary'
import { createHttpError } from './httpError.js'

export function uploadRoomImage(buffer) {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw createHttpError(
      503,
      'IMAGE_UPLOAD_NOT_CONFIGURED',
      'Room image uploads are not configured',
    )
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  })

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'hotel-booking/rooms', resource_type: 'image' },
      (error, result) => {
        if (error) {
          reject(createHttpError(502, 'IMAGE_UPLOAD_FAILED', 'Unable to upload the room image'))
          return
        }

        if (!result?.secure_url) {
          reject(createHttpError(502, 'IMAGE_UPLOAD_FAILED', 'Image provider returned no secure URL'))
          return
        }

        resolve(result.secure_url)
      },
    )

    stream.on('error', () => {
      reject(createHttpError(502, 'IMAGE_UPLOAD_FAILED', 'Unable to upload the room image'))
    })
    stream.end(buffer)
  })
}
