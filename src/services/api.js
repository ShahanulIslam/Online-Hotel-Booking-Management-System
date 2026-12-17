import axios from 'axios'
import {
  users,
  hotels,
  rooms,
  bookings,
  withRoomDetails,
  withBookingDetails,
  withOwnerBookingDetails,
  getHotelForRoom,
} from '../mock/data.js'

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
const NETWORK_DELAY = 500
export const AUTH_UNAUTHORIZED_EVENT = 'auth:unauthorized'

const apiClient = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('mockUser')
      window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT))
    }

    if (error.response?.data) {
      return Promise.reject(error.response.data)
    }

    return Promise.reject({
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'Unable to connect to the server',
        details: [],
      },
    })
  },
)

function success(data) {
  return { success: true, data }
}

function mockError(code, message, status = 400, details = []) {
  const error = {
    success: false,
    error: { code, message, details },
  }
  error.status = status
  return error
}

function delay() {
  return new Promise((resolve) => setTimeout(resolve, NETWORK_DELAY))
}

async function mockResult(operation) {
  await delay()
  try {
    return await operation()
  } catch (error) {
    if (error?.success === false) throw error
    throw mockError('INTERNAL_SERVER_ERROR', 'An unexpected mock server error occurred', 500)
  }
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('mockUser') || 'null')
  } catch {
    return null
  }
}

function requireCurrentUser() {
  const token = localStorage.getItem('token')
  const user = getStoredUser()
  if (!token || !user) {
    throw mockError('UNAUTHORIZED', 'Authentication required', 401)
  }
  return user
}

function requireRole(role) {
  const user = requireCurrentUser()
  if (user.role !== role) {
    throw mockError('FORBIDDEN', `${role === 'owner' ? 'Owner' : 'Customer'} role required`, 403)
  }
  return user
}

function overlapsCheckInOut(checkIn, checkOut, existingCheckIn, existingCheckOut) {
  return existingCheckIn < checkOut && existingCheckOut > checkIn
}

function findConfirmedOverlap(roomId, checkIn, checkOut, excludedBookingId = null) {
  return bookings.find((booking) =>
    booking.id !== excludedBookingId
    && booking.room_id === Number(roomId)
    && booking.status === 'confirmed'
    && overlapsCheckInOut(checkIn, checkOut, booking.check_in, booking.check_out),
  )
}

async function mockLogin(credentials) {
  const email = String(credentials?.email || '').trim().toLowerCase()
  const password = String(credentials?.password || '')

  if (!email || !password) {
    throw mockError('VALIDATION_ERROR', 'Email and password are required', 400)
  }

  const user = users.find((item) => item.email.toLowerCase() === email)
  if (!user || password.length < 6) {
    throw mockError('INVALID_CREDENTIALS', 'Invalid email or password', 401)
  }

  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role, created_at: user.created_at }
  const token = `mock-token-${user.role}-${user.id}`
  localStorage.setItem('token', token)
  localStorage.setItem('mockUser', JSON.stringify(safeUser))

  return success({ token, user: safeUser })
}

async function mockRegister(payload) {
  const name = String(payload?.name || '').trim()
  const email = String(payload?.email || '').trim().toLowerCase()
  const password = String(payload?.password || '')
  const role = payload?.role

  const details = []
  if (name.length < 2) details.push({ field: 'name', message: 'Name must be at least 2 characters' })
  if (!/^\S+@\S+\.\S+$/.test(email)) details.push({ field: 'email', message: 'Enter a valid email address' })
  if (password.length < 6) details.push({ field: 'password', message: 'Password must be at least 6 characters' })
  if (!['customer', 'owner'].includes(role)) details.push({ field: 'role', message: 'Role must be customer or owner' })
  if (details.length) throw mockError('VALIDATION_ERROR', 'Please correct the submitted fields', 400, details)
  if (users.some((item) => item.email.toLowerCase() === email)) {
    throw mockError('EMAIL_ALREADY_EXISTS', 'An account with this email already exists', 409)
  }

  const user = {
    id: Math.max(...users.map((item) => item.id)) + 1,
    name,
    email,
    role,
    created_at: new Date().toISOString(),
  }
  users.push(user)

  const token = `mock-token-${user.role}-${user.id}`
  localStorage.setItem('token', token)
  localStorage.setItem('mockUser', JSON.stringify(user))
  return success({ token, user })
}

async function mockGetMe() {
  const user = requireCurrentUser()
  return success({ user })
}

async function mockGetRooms(params = {}) {
  let result = rooms.filter((room) => room.is_available)

  const keyword = String(params.keyword || '').trim().toLowerCase()
  if (keyword) {
    result = result.filter((room) => {
      const hotel = getHotelForRoom(room)
      return room.name.toLowerCase().includes(keyword)
        || hotel?.city.toLowerCase().includes(keyword)
    })
  }

  if (params.city) {
    const city = String(params.city).trim().toLowerCase()
    result = result.filter((room) => getHotelForRoom(room)?.city.toLowerCase().includes(city))
  }

  if (params.minPrice !== undefined && params.minPrice !== '') {
    result = result.filter((room) => room.price_per_night >= Number(params.minPrice))
  }
  if (params.maxPrice !== undefined && params.maxPrice !== '') {
    result = result.filter((room) => room.price_per_night <= Number(params.maxPrice))
  }
  if (params.capacity !== undefined && params.capacity !== '') {
    result = result.filter((room) => room.capacity >= Number(params.capacity))
  }

  if (params.facilities) {
    const facilities = Array.isArray(params.facilities)
      ? params.facilities
      : String(params.facilities).split(',').map((item) => item.trim()).filter(Boolean)
    result = result.filter((room) => facilities.every((facility) => room.facilities.includes(facility)))
  }

  if (params.check_in && params.check_out) {
    result = result.filter((room) => !findConfirmedOverlap(room.id, params.check_in, params.check_out))
  }

  if (params.sort === 'price_asc') result.sort((a, b) => a.price_per_night - b.price_per_night)
  if (params.sort === 'price_desc') result.sort((a, b) => b.price_per_night - a.price_per_night)

  const page = Math.max(1, Number(params.page) || 1)
  const limit = Math.min(50, Math.max(1, Number(params.limit) || 12))
  const total = result.length
  const totalPages = Math.ceil(total / limit)
  const pagedRooms = result.slice((page - 1) * limit, page * limit).map(withRoomDetails)

  return success({
    rooms: pagedRooms,
    pagination: { page, limit, total, total_pages: totalPages },
  })
}

async function mockGetRoomById(id) {
  const room = rooms.find((item) => item.id === Number(id))
  if (!room) throw mockError('ROOM_NOT_FOUND', 'Room not found', 404)
  return success({ room: withRoomDetails(room) })
}

async function mockCreateBooking(payload) {
  const user = requireRole('customer')
  const roomId = Number(payload?.room_id)
  const checkIn = payload?.check_in
  const checkOut = payload?.check_out

  if (!roomId || !checkIn || !checkOut) {
    throw mockError('VALIDATION_ERROR', 'Room, check-in and check-out are required', 400)
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) {
    throw mockError('VALIDATION_ERROR', 'Dates must use YYYY-MM-DD format', 400)
  }
  if (checkOut <= checkIn) {
    throw mockError('VALIDATION_ERROR', 'Check-out must be after check-in', 422)
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (new Date(`${checkIn}T00:00:00`) < today) {
    throw mockError('VALIDATION_ERROR', 'Check-in cannot be in the past', 422)
  }

  const room = rooms.find((item) => item.id === roomId)
  if (!room) throw mockError('ROOM_NOT_FOUND', 'Room not found', 404)
  if (!room.is_available) throw mockError('ROOM_NOT_AVAILABLE', 'The selected room is not available', 409)
  if (findConfirmedOverlap(roomId, checkIn, checkOut)) {
    throw mockError('BOOKING_OVERLAP', 'This room is already confirmed for the selected dates', 409)
  }

  const nights = Math.round((new Date(`${checkOut}T00:00:00`) - new Date(`${checkIn}T00:00:00`)) / 86400000)
  const booking = {
    id: Math.max(0, ...bookings.map((item) => item.id)) + 1,
    user_id: user.id,
    room_id: roomId,
    check_in: checkIn,
    check_out: checkOut,
    total_price: nights * room.price_per_night,
    status: 'pending',
    created_at: new Date().toISOString(),
  }
  bookings.push(booking)
  return success({ booking: withBookingDetails(booking) })
}

async function mockGetMyBookings() {
  const user = requireRole('customer')
  const result = bookings.filter((booking) => booking.user_id === user.id).map(withBookingDetails)
  return success({ bookings: result })
}

async function mockCancelBooking(id) {
  const user = requireRole('customer')
  const booking = bookings.find((item) => item.id === Number(id))
  if (!booking) throw mockError('BOOKING_NOT_FOUND', 'Booking not found', 404)
  if (booking.user_id !== user.id) throw mockError('FORBIDDEN', 'You can only cancel your own bookings', 403)
  if (!['pending', 'confirmed'].includes(booking.status)) {
    throw mockError('BOOKING_STATUS_INVALID', 'Only pending or confirmed bookings can be cancelled', 409)
  }

  const checkInTime = new Date(`${booking.check_in}T00:00:00`).getTime()
  if (checkInTime - Date.now() <= 24 * 60 * 60 * 1000) {
    throw mockError('CANCELLATION_NOT_ALLOWED', 'A booking cannot be cancelled within 24 hours of check-in', 422)
  }

  booking.status = 'cancelled'
  return success({ booking: withBookingDetails(booking) })
}

function ownerOwnedRooms(owner) {
  const ownedHotelIds = hotels.filter((hotel) => hotel.owner_id === owner.id).map((hotel) => hotel.id)
  return rooms.filter((room) => ownedHotelIds.includes(room.hotel_id))
}

async function mockOwnerGetBookings(params = {}) {
  const owner = requireRole('owner')
  const ownedRoomIds = ownerOwnedRooms(owner).map((room) => room.id)
  let result = bookings.filter((booking) => ownedRoomIds.includes(booking.room_id))

  if (params.status && params.status !== 'all') {
    if (!['pending', 'confirmed', 'cancelled'].includes(params.status)) {
      throw mockError('VALIDATION_ERROR', 'Invalid status filter', 400)
    }
    result = result.filter((booking) => booking.status === params.status)
  }

  return success({ bookings: result.map(withOwnerBookingDetails) })
}

async function mockAdminGetBookings(params = {}) {
  requireRole('admin')
  let result = bookings

  if (params.status && params.status !== 'all') {
    if (!['pending', 'confirmed', 'cancelled'].includes(params.status)) {
      throw mockError('VALIDATION_ERROR', 'Invalid status filter', 400)
    }
    result = result.filter((booking) => booking.status === params.status)
  }

  return success({ bookings: result.map(withOwnerBookingDetails) })
}

async function mockConfirmBooking(id) {
  const owner = requireRole('owner')
  const booking = bookings.find((item) => item.id === Number(id))
  if (!booking) throw mockError('BOOKING_NOT_FOUND', 'Booking not found', 404)

  const room = rooms.find((item) => item.id === booking.room_id)
  const hotel = room ? getHotelForRoom(room) : null
  if (!room || hotel?.owner_id !== owner.id) {
    throw mockError('FORBIDDEN', 'You do not own this booking', 403)
  }
  if (booking.status !== 'pending') {
    throw mockError('BOOKING_STATUS_INVALID', 'Only pending bookings can be confirmed', 409)
  }
  if (findConfirmedOverlap(booking.room_id, booking.check_in, booking.check_out, booking.id)) {
    throw mockError('BOOKING_OVERLAP', 'Cannot confirm: another confirmed booking overlaps these dates', 409)
  }

  booking.status = 'confirmed'
  return success({ booking: { ...booking } })
}

async function mockRejectBooking(id) {
  const owner = requireRole('owner')
  const booking = bookings.find((item) => item.id === Number(id))
  if (!booking) throw mockError('BOOKING_NOT_FOUND', 'Booking not found', 404)

  const room = rooms.find((item) => item.id === booking.room_id)
  const hotel = room ? getHotelForRoom(room) : null
  if (!room || hotel?.owner_id !== owner.id) {
    throw mockError('FORBIDDEN', 'You do not own this booking', 403)
  }
  if (!['pending', 'confirmed'].includes(booking.status)) {
    throw mockError('BOOKING_STATUS_INVALID', 'Only pending or confirmed bookings can be rejected', 409)
  }

  booking.status = 'cancelled'
  return success({ booking: { ...booking } })
}

async function mockOwnerStats() {
  const owner = requireRole('owner')
  const ownedRooms = ownerOwnedRooms(owner)
  const ownedRoomIds = ownedRooms.map((room) => room.id)
  const ownedBookings = bookings.filter((booking) => ownedRoomIds.includes(booking.room_id))

  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const monthlyRevenue = ownedBookings
    .filter((booking) => {
      const checkIn = new Date(`${booking.check_in}T00:00:00`)
      return booking.status === 'confirmed' && checkIn >= monthStart && checkIn < monthEnd
    })
    .reduce((total, booking) => total + booking.total_price, 0)

  return success({
    stats: {
      total_rooms: ownedRooms.length,
      total_bookings: ownedBookings.length,
      pending_bookings: ownedBookings.filter((item) => item.status === 'pending').length,
      confirmed_bookings: ownedBookings.filter((item) => item.status === 'confirmed').length,
      cancelled_bookings: ownedBookings.filter((item) => item.status === 'cancelled').length,
      upcoming_checkins: ownedBookings.filter((item) => item.status === 'confirmed' && new Date(`${item.check_in}T00:00:00`) >= now).length,
      monthly_revenue: monthlyRevenue,
    },
  })
}

async function mockAdminStats() {
  requireRole('admin')
  const confirmed = bookings.filter((booking) => booking.status === 'confirmed')

  return success({
    stats: {
      total_bookings: bookings.length,
      pending_bookings: bookings.filter((booking) => booking.status === 'pending').length,
      confirmed_bookings: confirmed.length,
      cancelled_bookings: bookings.filter((booking) => booking.status === 'cancelled').length,
      confirmed_revenue: confirmed.reduce((total, booking) => total + booking.total_price, 0),
    },
  })
}

async function mockOwnerGetRooms(params = {}) {
  const owner = requireRole('owner')
  let result = ownerOwnedRooms(owner)
  if (params.hotel_id) {
    const hotelId = Number(params.hotel_id)
    const hotel = hotels.find((item) => item.id === hotelId && item.owner_id === owner.id)
    if (!hotel) throw mockError('FORBIDDEN', 'You do not own this hotel', 403)
    result = result.filter((room) => room.hotel_id === hotelId)
  }

  return success({ rooms: result.map((room) => ({ ...room })) })
}

async function mockOwnerGetHotels() {
  const owner = requireRole('owner')
  return success({
    hotels: hotels
      .filter((hotel) => hotel.owner_id === owner.id)
      .map((hotel) => ({ ...hotel })),
  })
}

async function mockCreateRoom(payload) {
  const owner = requireRole('owner')
  const hotelId = Number(payload?.hotel_id)
  const hotel = hotels.find((item) => item.id === hotelId)
  if (!hotel || hotel.owner_id !== owner.id) {
    throw mockError('FORBIDDEN', 'You can only add rooms to hotels you own', 403)
  }

  const details = []
  if (!payload?.name) details.push({ field: 'name', message: 'Name is required' })
  if (!payload?.type) details.push({ field: 'type', message: 'Type is required' })
  if (!payload?.price_per_night || Number(payload.price_per_night) <= 0) details.push({ field: 'price_per_night', message: 'Price must be greater than zero' })
  if (!payload?.capacity || Number(payload.capacity) <= 0) details.push({ field: 'capacity', message: 'Capacity must be greater than zero' })
  if (details.length) throw mockError('VALIDATION_ERROR', 'Please correct the submitted room fields', 400, details)

  const room = {
    id: Math.max(0, ...rooms.map((item) => item.id)) + 1,
    hotel_id: hotelId,
    name: payload.name,
    type: payload.type,
    price_per_night: Number(payload.price_per_night),
    capacity: Number(payload.capacity),
    facilities: Array.isArray(payload.facilities)
      ? payload.facilities
      : String(payload.facilities || '').split(',').map((item) => item.trim()).filter(Boolean),
    image_url: payload.image_url || 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80',
    is_available: payload.is_available ?? true,
  }
  rooms.push(room)
  return success({ room: { ...room } })
}

async function mockUpdateRoom(id, payload) {
  const owner = requireRole('owner')
  const room = rooms.find((item) => item.id === Number(id))
  if (!room) throw mockError('ROOM_NOT_FOUND', 'Room not found', 404)

  const hotel = getHotelForRoom(room)
  if (hotel?.owner_id !== owner.id) throw mockError('FORBIDDEN', 'You do not own this room', 403)

  if (payload?.hotel_id && Number(payload.hotel_id) !== room.hotel_id) {
    const nextHotel = hotels.find((item) => item.id === Number(payload.hotel_id))
    if (!nextHotel || nextHotel.owner_id !== owner.id) {
      throw mockError('FORBIDDEN', 'You can only move rooms to hotels you own', 403)
    }
  }

  if (payload && typeof payload === 'object') {
    const allowed = ['hotel_id', 'name', 'type', 'price_per_night', 'capacity', 'facilities', 'image_url', 'is_available']
    if (!Object.keys(payload).some((key) => allowed.includes(key))) {
      throw mockError('VALIDATION_ERROR', 'At least one room field must be supplied', 400)
    }

    if (payload.hotel_id !== undefined) room.hotel_id = Number(payload.hotel_id)
    if (payload.name !== undefined) room.name = payload.name
    if (payload.type !== undefined) room.type = payload.type
    if (payload.price_per_night !== undefined) room.price_per_night = Number(payload.price_per_night)
    if (payload.capacity !== undefined) room.capacity = Number(payload.capacity)
    if (payload.facilities !== undefined) {
      room.facilities = Array.isArray(payload.facilities)
        ? payload.facilities
        : String(payload.facilities).split(',').map((item) => item.trim()).filter(Boolean)
    }
    if (payload.image_url !== undefined) room.image_url = payload.image_url
    if (payload.is_available !== undefined) room.is_available = Boolean(payload.is_available)
  }

  return success({ room: { ...room } })
}

async function mockDeleteRoom(id) {
  const owner = requireRole('owner')
  const index = rooms.findIndex((item) => item.id === Number(id))
  if (index === -1) throw mockError('ROOM_NOT_FOUND', 'Room not found', 404)

  const room = rooms[index]
  const hotel = getHotelForRoom(room)
  if (hotel?.owner_id !== owner.id) throw mockError('FORBIDDEN', 'You do not own this room', 403)
  if (bookings.some((booking) => booking.room_id === room.id)) {
    throw mockError('ROOM_HAS_BOOKINGS', 'A room with existing bookings cannot be deleted', 409)
  }

  rooms.splice(index, 1)
  return success({ message: 'Room deleted successfully', deleted_room_id: room.id })
}

export async function login(credentials) {
  if (USE_MOCK) return mockResult(() => mockLogin(credentials))
  const response = await apiClient.post('/auth/login', credentials)
  return response.data
}

export async function register(payload) {
  if (USE_MOCK) return mockResult(() => mockRegister(payload))
  const response = await apiClient.post('/auth/register', payload)
  return response.data
}

export async function getMe() {
  if (USE_MOCK) return mockResult(() => mockGetMe())
  const response = await apiClient.get('/auth/me')
  return response.data
}

export async function getRooms(params = {}) {
  if (USE_MOCK) return mockResult(() => mockGetRooms(params))
  const response = await apiClient.get('/rooms', { params })
  return response.data
}

export async function getRoomById(id) {
  if (USE_MOCK) return mockResult(() => mockGetRoomById(id))
  const response = await apiClient.get(`/rooms/${id}`)
  return response.data
}

export async function createBooking(payload) {
  if (USE_MOCK) return mockResult(() => mockCreateBooking(payload))
  const response = await apiClient.post('/bookings', payload)
  return response.data
}

export async function getMyBookings() {
  if (USE_MOCK) return mockResult(() => mockGetMyBookings())
  const response = await apiClient.get('/bookings/my')
  return response.data
}

export async function cancelBooking(id) {
  if (USE_MOCK) return mockResult(() => mockCancelBooking(id))
  const response = await apiClient.patch(`/bookings/${id}/cancel`)
  return response.data
}

export async function ownerGetBookings(params = {}) {
  if (USE_MOCK) return mockResult(() => mockOwnerGetBookings(params))
  const response = await apiClient.get('/owner/bookings', { params })
  return response.data
}

export async function adminGetBookings(params = {}) {
  if (USE_MOCK) return mockResult(() => mockAdminGetBookings(params))
  const response = await apiClient.get('/admin/bookings', { params })
  return response.data
}

export async function confirmBooking(id) {
  if (USE_MOCK) return mockResult(() => mockConfirmBooking(id))
  const response = await apiClient.patch(`/owner/bookings/${id}/confirm`)
  return response.data
}

export async function rejectBooking(id) {
  if (USE_MOCK) return mockResult(() => mockRejectBooking(id))
  const response = await apiClient.patch(`/owner/bookings/${id}/reject`)
  return response.data
}

export async function ownerStats() {
  if (USE_MOCK) return mockResult(() => mockOwnerStats())
  const response = await apiClient.get('/owner/stats')
  return response.data
}

export async function adminStats() {
  if (USE_MOCK) return mockResult(() => mockAdminStats())
  const response = await apiClient.get('/admin/stats')
  return response.data
}

export async function ownerGetRooms(params = {}) {
  if (USE_MOCK) return mockResult(() => mockOwnerGetRooms(params))
  const response = await apiClient.get('/owner/rooms', { params })
  return response.data
}

export async function ownerGetHotels() {
  if (USE_MOCK) return mockResult(() => mockOwnerGetHotels())
  const response = await apiClient.get('/owner/hotels')
  return response.data
}

export async function createRoom(payload) {
  if (USE_MOCK) return mockResult(() => mockCreateRoom(payload))

  const config = {}
  let body = payload
  if (payload?.image instanceof File) {
    body = new FormData()
    Object.entries(payload).forEach(([key, value]) => {
      if (key === 'image') body.append('image', value)
      else if (key === 'facilities') body.append(key, JSON.stringify(value))
      else body.append(key, value)
    })
    config.headers = { 'Content-Type': 'multipart/form-data' }
  }

  const response = await apiClient.post('/rooms', body, config)
  return response.data
}

export async function updateRoom(id, payload) {
  if (USE_MOCK) return mockResult(() => mockUpdateRoom(id, payload))

  const config = {}
  let body = payload
  if (payload?.image instanceof File) {
    body = new FormData()
    Object.entries(payload).forEach(([key, value]) => {
      if (key === 'image') body.append('image', value)
      else if (key === 'facilities') body.append(key, JSON.stringify(value))
      else body.append(key, value)
    })
    config.headers = { 'Content-Type': 'multipart/form-data' }
  }

  const response = await apiClient.put(`/rooms/${id}`, body, config)
  return response.data
}

export async function deleteRoom(id) {
  if (USE_MOCK) return mockResult(() => mockDeleteRoom(id))
  const response = await apiClient.delete(`/rooms/${id}`)
  return response.data
}

export { apiClient, USE_MOCK }
