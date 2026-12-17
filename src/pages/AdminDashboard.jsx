import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiDollarSign,
  FiUsers,
  FiXCircle,
} from 'react-icons/fi'
import { adminGetBookings, adminStats } from '../services/api.js'

function getErrorMessage(error, fallback) {
  return error?.error?.message || error?.message || fallback
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0))
}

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

function StatusBadge({ status }) {
  const styles = {
    confirmed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    cancelled: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  }

  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${styles[status] || 'bg-slate-50 text-slate-700 ring-slate-600/20'}`}>
      {status}
    </span>
  )
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [bookings, setBookings] = useState([])
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      setLoading(true)
      setError('')
      try {
        const [statsResponse, bookingsResponse] = await Promise.all([
          adminStats(),
          adminGetBookings({
            status: statusFilter === 'all' ? undefined : statusFilter,
          }),
        ])
        if (!active) return
        setStats(statsResponse.data?.stats || null)
        setBookings(bookingsResponse.data?.bookings || [])
      } catch (requestError) {
        if (active) {
          const message = getErrorMessage(requestError, 'Unable to load the admin dashboard.')
          setError(message)
          toast.error(message)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDashboard()
    return () => {
      active = false
    }
  }, [statusFilter, retryCount])

  const statCards = [
    {
      label: 'Total bookings',
      value: stats?.total_bookings ?? 0,
      icon: FiUsers,
      iconClass: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Pending',
      value: stats?.pending_bookings ?? 0,
      icon: FiClock,
      iconClass: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Confirmed',
      value: stats?.confirmed_bookings ?? 0,
      icon: FiCheckCircle,
      iconClass: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Confirmed revenue',
      value: formatCurrency(stats?.confirmed_revenue),
      icon: FiDollarSign,
      iconClass: 'bg-violet-50 text-violet-600',
    },
  ]

  return (
    <main className="mx-auto min-h-[65vh] max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mb-8">
        <p className="mb-2 text-sm font-semibold uppercase tracking-[0.18em] text-primary">System administration</p>
        <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">Admin Dashboard</h1>
        <p className="mt-2 text-slate-500">View customer bookings across every hotel and room.</p>
      </div>

      {loading ? (
        <div className="space-y-6" aria-label="Loading admin dashboard">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-10 text-center">
          <FiXCircle className="mx-auto mb-3 size-8 text-rose-500" aria-hidden="true" />
          <p className="font-semibold text-slate-900">Could not load dashboard</p>
          <p className="mt-1 text-sm text-slate-500">{error}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {statCards.map((card) => {
              const Icon = card.icon
              return (
                <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-500">{card.label}</p>
                      <p className="mt-2 text-2xl font-bold text-slate-900">{card.value}</p>
                    </div>
                    <div className={`grid size-11 place-items-center rounded-xl ${card.iconClass}`}>
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Customer bookings</h2>
                <p className="mt-1 text-sm text-slate-500">All bookings across the system.</p>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                Status
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-primary"
                >
                  <option value="all">All</option>
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </label>
            </div>

            {bookings.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <FiCalendar className="mx-auto mb-3 size-8 text-slate-400" aria-hidden="true" />
                <p className="font-semibold text-slate-900">No bookings found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Room</th>
                      <th className="px-4 py-3 font-semibold">Hotel</th>
                      <th className="px-4 py-3 font-semibold">Dates</th>
                      <th className="px-4 py-3 font-semibold">Total</th>
                      <th className="px-6 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bookings.map((booking) => (
                      <tr key={booking.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-4">
                          <p className="font-semibold text-slate-900">{booking.customer?.name || 'Customer'}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{booking.customer?.email || '—'}</p>
                        </td>
                        <td className="px-4 py-4 text-sm font-semibold text-slate-800">{booking.room?.name || 'Room'}</td>
                        <td className="px-4 py-4">
                          <p className="text-sm font-semibold text-slate-800">{booking.room?.hotel?.name || '—'}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{booking.room?.hotel?.city || '—'}</p>
                        </td>
                        <td className="px-4 py-4 text-sm text-slate-600">
                          {formatDate(booking.check_in)} – {formatDate(booking.check_out)}
                        </td>
                        <td className="px-4 py-4 text-sm font-semibold text-slate-800">{formatCurrency(booking.total_price)}</td>
                        <td className="px-6 py-4"><StatusBadge status={booking.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  )
}
