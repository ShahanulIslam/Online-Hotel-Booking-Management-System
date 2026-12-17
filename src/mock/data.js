const createdAt = '2026-01-10T09:30:00.000Z'

export const users = [
  {
    id: 1,
    name: 'Arif Rahman',
    email: 'arif.customer@example.com',
    role: 'customer',
    created_at: createdAt,
  },
  {
    id: 2,
    name: 'Nadia Islam',
    email: 'nadia.owner@example.com',
    role: 'owner',
    created_at: createdAt,
  },
  {
    id: 3,
    name: 'Tanvir Hasan',
    email: 'tanvir.owner@example.com',
    role: 'owner',
    created_at: createdAt,
  },
  {
    id: 4,
    name: 'System Administrator',
    email: 'admin@example.com',
    role: 'admin',
    created_at: createdAt,
  },
]

export const hotels = [
  {
    id: 1,
    owner_id: 2,
    name: 'Seaside Hotel',
    address: '12 Ocean Road',
    city: 'Mumbai',
    description: 'A comfortable beachfront hotel with sea views and modern amenities.',
  },
  {
    id: 2,
    owner_id: 2,
    name: 'Sunrise Residency',
    address: '45 Market Avenue',
    city: 'Delhi',
    description: 'A stylish city hotel close to major attractions and transport links.',
  },
  {
    id: 3,
    owner_id: 3,
    name: 'Mountain View Inn',
    address: '8 Highland Road',
    city: 'Manali',
    description: 'A peaceful mountain retreat surrounded by pine forests.',
  },
]

export const rooms = [
  {
    id: 1,
    hotel_id: 1,
    name: 'Ocean View Deluxe',
    type: 'deluxe',
    price_per_night: 3500,
    capacity: 2,
    facilities: ['wifi', 'ac', 'breakfast', 'tv'],
    image_url: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=80',
    is_available: true,
  },
  {
    id: 2,
    hotel_id: 1,
    name: 'Seaside Family Suite',
    type: 'suite',
    price_per_night: 5200,
    capacity: 4,
    facilities: ['wifi', 'ac', 'breakfast', 'tv', 'balcony'],
    image_url: 'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=80',
    is_available: true,
  },
  {
    id: 3,
    hotel_id: 2,
    name: 'Executive City Room',
    type: 'executive',
    price_per_night: 2800,
    capacity: 2,
    facilities: ['wifi', 'ac', 'tv', 'workdesk'],
    image_url: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80',
    is_available: true,
  },
  {
    id: 4,
    hotel_id: 2,
    name: 'Sunrise Premium Suite',
    type: 'suite',
    price_per_night: 4600,
    capacity: 3,
    facilities: ['wifi', 'ac', 'breakfast', 'tv', 'minibar'],
    image_url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80',
    is_available: true,
  },
  {
    id: 5,
    hotel_id: 3,
    name: 'Mountain Cabin',
    type: 'cabin',
    price_per_night: 3900,
    capacity: 3,
    facilities: ['wifi', 'heating', 'breakfast', 'fireplace'],
    image_url: 'https://images.unsplash.com/photo-1542718610-a1d656d1884c?auto=format&fit=crop&w=1200&q=80',
    is_available: true,
  },
  {
    id: 6,
    hotel_id: 3,
    name: 'Pine Valley Room',
    type: 'standard',
    price_per_night: 2200,
    capacity: 2,
    facilities: ['wifi', 'heating', 'tv'],
    image_url: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
    is_available: false,
  },
]

export const bookings = [
  {
    id: 10,
    user_id: 1,
    room_id: 1,
    check_in: '2026-12-20',
    check_out: '2026-12-23',
    total_price: 10500,
    status: 'confirmed',
    created_at: '2026-11-01T10:15:00.000Z',
  },
  {
    id: 11,
    user_id: 1,
    room_id: 3,
    check_in: '2027-01-12',
    check_out: '2027-01-15',
    total_price: 8400,
    status: 'pending',
    created_at: '2026-12-02T14:20:00.000Z',
  },
  {
    id: 12,
    user_id: 1,
    room_id: 5,
    check_in: '2026-09-05',
    check_out: '2026-09-08',
    total_price: 11700,
    status: 'cancelled',
    created_at: '2026-08-20T08:00:00.000Z',
  },
]

export function getHotelForRoom(room) {
  const hotel = hotels.find((item) => item.id === room.hotel_id)
  return hotel ? { ...hotel } : null
}

export function withRoomDetails(room) {
  if (!room) return null
  const hotel = getHotelForRoom(room)
  return {
    ...room,
    hotel,
  }
}

export function withBookingDetails(booking) {
  if (!booking) return null
  const room = rooms.find((item) => item.id === booking.room_id)
  if (!room) return { ...booking }
  const hotel = getHotelForRoom(room)
  return {
    ...booking,
    room: {
      id: room.id,
      name: room.name,
      type: room.type,
      price_per_night: room.price_per_night,
      image_url: room.image_url,
      hotel: hotel
        ? {
            id: hotel.id,
            name: hotel.name,
            city: hotel.city,
          }
        : null,
    },
  }
}

export function withOwnerBookingDetails(booking) {
  if (!booking) return null
  const customer = users.find((item) => item.id === booking.user_id)
  const room = rooms.find((item) => item.id === booking.room_id)
  const hotel = room ? getHotelForRoom(room) : null
  return {
    ...booking,
    customer: customer
      ? { id: customer.id, name: customer.name, email: customer.email }
      : null,
    room: room
      ? {
          id: room.id,
          name: room.name,
          hotel: hotel
            ? { id: hotel.id, name: hotel.name, city: hotel.city }
            : null,
        }
      : null,
  }
}

export default { users, hotels, rooms, bookings }
