import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiMapPin,
  FiMail,
  FiUser,
  FiX,
  FiXCircle,
} from 'react-icons/fi'
import { useAuth } from '../context/AuthContext.jsx'
import { cancelBooking, getMyBookings } from '../services/api.js'

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0))
}

function getErrorMessage(error, fallback) {
  return error?.error?.message || error?.message || fallback
}

function StatusBadge({ status }) {
  const styles = {
    confirmed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    cancelled: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${styles[status] || 'bg-slate-50 text-slate-700 ring-slate-600/20'}`}
    >
      {status === 'confirmed' && <FiCheckCircle aria-hidden="true" />}
      {status === 'pending' && <FiClock aria-hidden="true" />}
      {status === 'cancelled' && <FiXCircle aria-hidden="true" />}
      {status || 'Unknown'}
    </span>
  )
}

export default function CustomerDashboard() {
  const { user } = useAuth()
  const [bookings, setBookings] = useState([])
  const [activeTab, setActiveTab] = useState('upcoming')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true

    async function loadBookings() {
      setLoading(true)
      setError('')
      try {
        const response = await getMyBookings()
        if (active) setBookings(response.data?.bookings || [])
      } catch (requestError) {
        if (active) {
          setBookings([])
          setError(getErrorMessage(requestError, 'Unable to load your bookings.'))
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadBookings()
    return () => {
      active = false
    }
  }, [retryCount])

  useEffect(() => {
    if (!selectedBooking) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !cancelling) setSelectedBooking(null)
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [selectedBooking, cancelling])

  const groupedBookings = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    return bookings.reduce(
      (groups, booking) => {
        const checkOut = new Date(`${booking.check_out}T00:00:00`)
        const key = checkOut < today ? 'past' : 'upcoming'
        groups[key].push(booking)
        return groups
      },
      { upcoming: [], past: [] },
    )
  }, [bookings])

  const visibleBookings = activeTab === 'upcoming'
    ? [...groupedBookings.upcoming].sort((a, b) => String(a.check_in).localeCompare(String(b.check_in)))
    : [...groupedBookings.past].sort((a, b) => String(b.check_out).localeCompare(String(a.check_out)))

  async function handleCancel() {
    if (!selectedBooking) return
    setCancelling(true)
    try {
      const response = await cancelBooking(selectedBooking.id)
      const updatedBooking = response.data?.booking

      setBookings((current) =>
        current.map((booking) =>
          booking.id === selectedBooking.id
            ? updatedBooking || { ...booking, status: 'cancelled' }
            : booking,
        ),
      )
      setSelectedBooking(null)
      toast.success('Booking cancelled successfully.')
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to cancel this booking.'))
    } finally {
      setCancelling(false)
    }
  }

  const initials = user?.name
    ?.split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((name) => name[0])
    .join('')
    .toUpperCase() || 'CU'

  return (
    <main className="mx-auto min-h-[65vh] max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mb-8">
        <p className="mb-2 text-sm font-semibold uppercase tracking-[0.18em] text-primary">My account</p>
        <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">Customer Dashboard</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-white">
              {initials}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-slate-900">{user?.name || 'Customer'}</h2>
              <p className="mt-1 text-sm capitalize text-slate-500">Customer account</p>
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-slate-100 pt-5">
            <div className="flex items-start gap-3 text-sm text-slate-600">
              <FiUser className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>{user?.name || 'Name unavailable'}</span>
            </div>
            <div className="flex items-start gap-3 text-sm text-slate-600">
              <FiMail className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="break-all">{user?.email || 'Email unavailable'}</span>
            </div>
          </div>
        </aside>

        <section className="min-w-0">
          <div className="border-b border-slate-200">
            <div className="flex gap-6" role="tablist" aria-label="Booking history">
              {[
                { id: 'upcoming', label: 'Upcoming', count: groupedBookings.upcoming.length },
                { id: 'past', label: 'Past', count: groupedBookings.past.length },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative pb-4 text-sm font-semibold transition-colors ${
                    activeTab === tab.id ? 'text-primary' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                  <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                    {tab.count}
                  </span>
                  {activeTab === tab.id && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {loading && (
              <div className="space-y-4" aria-label="Loading bookings">
                {[1, 2].map((item) => (
                  <div key={item} className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
                ))}
              </div>
            )}

            {!loading && error && (
              <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
                <FiXCircle className="mx-auto mb-3 size-8 text-rose-500" aria-hidden="true" />
                <p className="font-semibold text-slate-900">Could not load bookings</p>
                <p className="mt-1 text-sm text-slate-500">{error}</p>
                <button
                  type="button"
                  onClick={() => setRetryCount((count) => count + 1)}
                  className="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Try again
                </button>
              </div>
            )}

            {!loading && !error && visibleBookings.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                <FiCalendar className="mx-auto mb-3 size-8 text-slate-400" aria-hidden="true" />
                <h2 className="font-bold text-slate-900">No {activeTab} bookings</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {activeTab === 'upcoming'
                    ? 'Your future reservations will appear here.'
                    : 'Completed and past reservations will appear here.'}
                </p>
              </div>
            )}

            {!loading && !error && visibleBookings.map((booking) => (
              <article key={booking.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="grid sm:grid-cols-[180px_minmax(0,1fr)]">
                  {booking.room?.image_url ? (
                    <img
                      src={booking.room.image_url}
                      alt={booking.room.name || 'Hotel room'}
                      className="h-48 w-full object-cover sm:h-full"
                    />
                  ) : (
                    <div className="flex h-48 items-center justify-center bg-slate-100 text-slate-400 sm:h-full">
                      <FiCalendar className="size-8" aria-hidden="true" />
                    </div>
                  )}

                  <div className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900">{booking.room?.name || 'Room'}</h2>
                        <div className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                          <FiMapPin className="shrink-0" aria-hidden="true" />
                          <span>
                            {booking.room?.hotel?.name
                              ? `${booking.room.hotel.name}${booking.room.hotel.city ? `, ${booking.room.hotel.city}` : ''}`
                              : 'Hotel details unavailable'}
                          </span>
                        </div>
                      </div>
                      <StatusBadge status={booking.status} />
                    </div>

                    <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Check-in</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">{formatDate(booking.check_in)}</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Check-out</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">{formatDate(booking.check_out)}</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total</p>
                        <p className="mt-1 text-sm font-bold text-primary">{formatCurrency(booking.total_price)}</p>
                      </div>
                    </div>

                    {activeTab === 'upcoming' && ['pending', 'confirmed'].includes(booking.status) && (
                      <div className="mt-5 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setSelectedBooking(booking)}
                          className="rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50"
                        >
                          Cancel booking
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !cancelling) setSelectedBooking(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-dialog-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="cancel-dialog-title" className="text-xl font-bold text-slate-900">Cancel booking?</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  This will cancel your stay at <span className="font-semibold text-slate-900">{selectedBooking.room?.name || 'this room'}</span>.
                  This action cannot be undone.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close confirmation"
                disabled={cancelling}
                onClick={() => setSelectedBooking(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                <FiX className="size-5" />
              </button>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setSelectedBooking(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Keep booking
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancel}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {cancelling ? 'Cancelling...' : 'Yes, cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
