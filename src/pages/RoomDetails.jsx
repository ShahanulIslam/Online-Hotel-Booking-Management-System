import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  FiCoffee,
  FiMapPin,
  FiShield,
  FiSun,
  FiTv,
  FiWifi,
  FiWind,
  FiUsers,
} from 'react-icons/fi'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { createBooking, getRoomById } from '../services/api.js'

const facilityIcons = {
  wifi: FiWifi,
  ac: FiWind,
  breakfast: FiCoffee,
  tv: FiTv,
  balcony: FiSun,
  heating: FiSun,
  fireplace: FiSun,
  workdesk: FiCoffee,
  minibar: FiCoffee,
  pool: FiSun,
}

function getApiError(error) {
  const payload = error?.response?.data || error
  const apiError = payload?.error || payload
  return apiError?.message || payload?.message || error?.message || 'Unable to create your booking.'
}

function formatDate(date) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

export default function RoomDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, user } = useAuth()
  const [room, setRoom] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [bookingError, setBookingError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true

    async function loadRoom() {
      setLoading(true)
      setLoadError('')
      try {
        const response = await getRoomById(id)
        if (active) setRoom(response.data?.room || null)
      } catch (error) {
        if (active) setLoadError(getApiError(error))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadRoom()
    return () => {
      active = false
    }
  }, [id])

  const today = new Date().toISOString().split('T')[0]
  let nights = 0
  if (checkIn && checkOut) {
    const start = new Date(`${checkIn}T00:00:00`)
    const end = new Date(`${checkOut}T00:00:00`)
    nights = Math.max(0, Math.round((end - start) / 86400000))
  }
  const totalPrice = room ? nights * room.price_per_night : 0

  async function handleBooking(event) {
    event.preventDefault()
    setBookingError('')

    if (!checkIn || !checkOut) {
      setBookingError('Please select both check-in and check-out dates.')
      return
    }
    if (checkOut <= checkIn) {
      setBookingError('Check-out must be after check-in.')
      return
    }
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } })
      return
    }
    if (user?.role !== 'customer') {
      setBookingError('Only customer accounts can make bookings.')
      return
    }

    setSubmitting(true)
    try {
      await createBooking({
        room_id: room.id,
        check_in: checkIn,
        check_out: checkOut,
      })
      toast.success('Booking created successfully!')
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setBookingError(getApiError(error))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="aspect-[16/7] animate-pulse rounded-3xl bg-slate-200" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-4">
            <div className="h-9 w-2/3 animate-pulse rounded bg-slate-200" />
            <div className="h-24 animate-pulse rounded bg-slate-100" />
          </div>
          <div className="h-96 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      </main>
    )
  }

  if (loadError || !room) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-red-200 bg-red-50 px-8 py-12 text-center">
          <h1 className="text-2xl font-bold text-slate-900">Room unavailable</h1>
          <p className="mt-2 text-red-700">{loadError || 'This room could not be found.'}</p>
        </div>
      </main>
    )
  }

  const hotel = room.hotel
  const checkInDate = checkIn ? new Date(`${checkIn}T00:00:00`) : null

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="mb-7">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary">
          <FiMapPin /> {hotel?.city || 'Destination'}{hotel?.name ? ` · ${hotel.name}` : ''}
        </p>
        <h1 className="text-3xl font-bold text-slate-950 sm:text-4xl">{room.name}</h1>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-100">
        <img src={room.image_url} alt={room.name} className="aspect-[16/7] min-h-72 w-full object-cover" />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div>
          <section>
            <h2 className="text-2xl font-bold text-slate-950">About this room</h2>
            <p className="mt-3 max-w-3xl leading-7 text-slate-600">
              {hotel?.description || 'Enjoy a comfortable stay with modern amenities and convenient access to local attractions.'}
            </p>
          </section>

          <section className="mt-8 border-t border-slate-200 pt-8">
            <h2 className="text-xl font-bold text-slate-950">Amenities</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {(room.facilities || []).map((facility) => {
                const Icon = facilityIcons[facility] || FiShield
                return (
                  <div key={facility} className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700">
                    <Icon className="text-primary" size={19} />
                    <span className="capitalize">{facility.replaceAll('_', ' ')}</span>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="mt-8 border-t border-slate-200 pt-8">
            <h2 className="text-xl font-bold text-slate-950">Good to know</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="flex gap-3 rounded-xl bg-slate-50 p-4">
                <FiUsers className="mt-0.5 shrink-0 text-primary" />
                <div><p className="font-semibold text-slate-900">Sleeps {room.capacity}</p><p className="mt-1 text-sm text-slate-500">Ideal for up to {room.capacity} guests.</p></div>
              </div>
              <div className="flex gap-3 rounded-xl bg-slate-50 p-4">
                <FiShield className="mt-0.5 shrink-0 text-primary" />
                <div><p className="font-semibold text-slate-900">Secure booking</p><p className="mt-1 text-sm text-slate-500">Your reservation is held safely.</p></div>
              </div>
            </div>
          </section>
        </div>

        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-lg lg:sticky lg:top-28">
          <div className="flex items-end justify-between border-b border-slate-200 pb-5">
            <div>
              <span className="text-2xl font-bold text-slate-950">₹{room.price_per_night.toLocaleString()}</span>
              <span className="text-sm text-slate-500"> / night</span>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
              {room.is_available ? 'Available' : 'Unavailable'}
            </span>
          </div>

          <form onSubmit={handleBooking} noValidate className="mt-5 space-y-4">
            {bookingError && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {bookingError}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="check-in" className="mb-1.5 block text-xs font-bold uppercase text-slate-500">Check-in</label>
                <input
                  id="check-in"
                  type="date"
                  min={today}
                  value={checkIn}
                  onChange={(event) => {
                    setCheckIn(event.target.value)
                    setBookingError('')
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
                />
              </div>
              <div>
                <label htmlFor="check-out" className="mb-1.5 block text-xs font-bold uppercase text-slate-500">Check-out</label>
                <input
                  id="check-out"
                  type="date"
                  min={checkIn || today}
                  value={checkOut}
                  onChange={(event) => {
                    setCheckOut(event.target.value)
                    setBookingError('')
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
                />
              </div>
            </div>

            {nights > 0 ? (
              <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>{nights} night{nights === 1 ? '' : 's'} × ₹{room.price_per_night.toLocaleString()}</span>
                  <span>₹{totalPrice.toLocaleString()}</span>
                </div>
                {checkInDate && <p className="text-xs text-slate-500">{formatDate(checkInDate)}{checkOut ? ` – ${formatDate(new Date(`${checkOut}T00:00:00`))}` : ''}</p>}
                <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-950">
                  <span>Total</span><span>₹{totalPrice.toLocaleString()}</span>
                </div>
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">Select dates to calculate the total.</p>
            )}

            <button
              type="submit"
              disabled={submitting || !room.is_available}
              className="flex w-full items-center justify-center rounded-lg bg-primary px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Booking...
                </>
              ) : isAuthenticated ? 'Reserve now' : 'Sign in to reserve'}
            </button>
          </form>
        </aside>
      </div>
    </main>
  )
}
