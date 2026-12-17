function parseFacilities(value) {
  if (Array.isArray(value)) return value
  if (typeof value !== 'string' || value.length === 0) return []

  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function formatHotel(row) {
  return {
    id: Number(row.id),
    owner_id: Number(row.owner_id),
    name: row.name,
    address: row.address,
    city: row.city,
    description: row.description ?? '',
  }
}

export function formatRoom(row) {
  const isAvailable = row.is_available === true
    || row.is_available === 1
    || row.is_available === '1'
    || row.is_available === 'true'
  const room = {
    id: Number(row.id),
    hotel_id: Number(row.hotel_id),
    name: row.name,
    type: row.type,
    price_per_night: Number(row.price_per_night),
    capacity: Number(row.capacity),
    facilities: parseFacilities(row.facilities),
    image_url: row.image_url,
    is_available: isAvailable,
  }

  if (row.related_hotel_id !== undefined) {
    room.hotel = {
      id: Number(row.related_hotel_id),
      name: row.hotel_name,
      address: row.hotel_address,
      city: row.hotel_city,
      description: row.hotel_description ?? '',
    }
  }

  return room
}

export function formatOwnerRoom(row) {
  const { hotel: _hotel, ...room } = formatRoom(row)
  return room
}
