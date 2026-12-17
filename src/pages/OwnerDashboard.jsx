import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  FiHome,
  FiCalendar,
  FiDollarSign,
  FiEdit2,
  FiPlus,
  FiTrash2,
  FiUpload,
  FiX,
} from 'react-icons/fi'
import {
  confirmBooking,
  createRoom,
  deleteRoom,
  ownerGetHotels,
  ownerGetBookings,
  ownerGetRooms,
  ownerStats,
  rejectBooking,
  updateRoom,
} from '../services/api.js'

const facilitiesOptions = [
  { value: 'wifi', label: 'Wi-Fi' },
  { value: 'ac', label: 'Air conditioning' },
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'tv', label: 'TV' },
  { value: 'balcony', label: 'Balcony' },
  { value: 'workdesk', label: 'Work desk' },
  { value: 'heating', label: 'Heating' },
  { value: 'minibar', label: 'Minibar' },
]

const emptyForm = {
  name: '',
  type: 'standard',
  price_per_night: '',
  capacity: 2,
  facilities: [],
  hotel_id: '',
  image_url: '',
  image: null,
  is_available: true,
}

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

export default function OwnerDashboard() {
  const [stats, setStats] = useState(null)
  const [hotels, setHotels] = useState([])
  const [rooms, setRooms] = useState([])
  const [bookings, setBookings] = useState([])
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [roomModalOpen, setRoomModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [editingRoom, setEditingRoom] = useState(null)
  const [deletingRoom, setDeletingRoom] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [actionId, setActionId] = useState(null)
  const [availabilityId, setAvailabilityId] = useState(null)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      setLoading(true)
      setError('')
      try {
        const [statsResponse, roomsResponse, hotelsResponse] = await Promise.all([
          ownerStats(),
          ownerGetRooms(),
          ownerGetHotels(),
        ])
        if (!active) return
        setStats(statsResponse.data?.stats || null)
        setRooms(roomsResponse.data?.rooms || [])
        setHotels(hotelsResponse.data?.hotels || [])
      } catch (requestError) {
        if (active) {
          setError(getErrorMessage(requestError, 'Unable to load your dashboard.'))
          toast.error(getErrorMessage(requestError, 'Unable to load your dashboard.'))
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDashboard()
    return () => {
      active = false
    }
  }, [retryCount])

  useEffect(() => {
    let active = true

    async function loadBookings() {
      try {
        const response = await ownerGetBookings({
          status: statusFilter === 'all' ? undefined : statusFilter,
        })
        if (active) setBookings(response.data?.bookings || [])
      } catch (requestError) {
        if (active) toast.error(getErrorMessage(requestError, 'Unable to load bookings.'))
      }
    }

    loadBookings()
    return () => {
      active = false
    }
  }, [statusFilter, retryCount])

  function openAddModal() {
    setEditingRoom(null)
    setForm({
      ...emptyForm,
      hotel_id: hotels[0]?.id ? String(hotels[0].id) : '',
    })
    setRoomModalOpen(true)
  }

  function openEditModal(room) {
    setEditingRoom(room)
    setForm({
      name: room.name || '',
      type: room.type || 'standard',
      price_per_night: room.price_per_night || '',
      capacity: room.capacity || 2,
      facilities: room.facilities || [],
      hotel_id: String(room.hotel_id || ''),
      image_url: room.image_url || '',
      image: null,
      is_available: room.is_available !== false,
    })
    setRoomModalOpen(true)
  }

  function closeRoomModal() {
    if (saving) return
    setRoomModalOpen(false)
    setEditingRoom(null)
    setForm(emptyForm)
  }

  function toggleFacility(value) {
    setForm((current) => ({
      ...current,
      facilities: current.facilities.includes(value)
        ? current.facilities.filter((item) => item !== value)
        : [...current.facilities, value],
    }))
  }

  async function handleRoomSubmit(event) {
    event.preventDefault()
    setSaving(true)

    const payload = {
      hotel_id: Number(form.hotel_id),
      name: form.name.trim(),
      type: form.type,
      price_per_night: Number(form.price_per_night),
      capacity: Number(form.capacity),
      facilities: form.facilities,
      is_available: form.is_available,
      ...(form.image
        ? { image: form.image, image_url: form.image_url || undefined }
        : { image_url: form.image_url }),
    }

    try {
      if (editingRoom) {
        await updateRoom(editingRoom.id, payload)
        toast.success('Room updated successfully.')
      } else {
        await createRoom(payload)
        toast.success('Room added successfully.')
      }
      setRoomModalOpen(false)
      setEditingRoom(null)
      setForm(emptyForm)
      setRetryCount((count) => count + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to save the room.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleAvailability(room) {
    setAvailabilityId(room.id)
    try {
      await updateRoom(room.id, { is_available: !room.is_available })
      setRooms((current) =>
        current.map((item) =>
          item.id === room.id ? { ...item, is_available: !room.is_available } : item,
        ),
      )
      toast.success(`Room marked ${room.is_available ? 'unavailable' : 'available'}.`)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to update availability.'))
    } finally {
      setAvailabilityId(null)
    }
  }

  async function handleDelete() {
    if (!deletingRoom) return
    setSaving(true)
    try {
      await deleteRoom(deletingRoom.id)
      toast.success('Room deleted successfully.')
      setDeleteModalOpen(false)
      setDeletingRoom(null)
      setRetryCount((count) => count + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to delete the room.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleBookingAction(booking, action) {
    setActionId(booking.id)
    try {
      if (action === 'confirm') {
        await confirmBooking(booking.id)
        toast.success('Booking confirmed.')
      } else {
        await rejectBooking(booking.id)
        toast.success('Booking rejected.')
      }
      setRetryCount((count) => count + 1)
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, `Unable to ${action} the booking.`))
    } finally {
      setActionId(null)
    }
  }

  const statCards = [
    {
      label: 'Total rooms',
      value: stats?.total_rooms ?? 0,
      icon: FiHome,
      iconClass: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Total bookings',
      value: stats?.total_bookings ?? 0,
      icon: FiCalendar,
      iconClass: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Pending',
      value: stats?.pending_bookings ?? 0,
      icon: FiCalendar,
      iconClass: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Monthly revenue',
      value: formatCurrency(stats?.monthly_revenue),
      icon: FiDollarSign,
      iconClass: 'bg-emerald-50 text-emerald-600',
    },
  ]

  return (
    <main className="mx-auto min-h-[65vh] max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.18em] text-primary">Hotel management</p>
          <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">Owner Dashboard</h1>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <FiPlus aria-hidden="true" />
          Add room
        </button>
      </div>

      {loading ? (
        <div className="space-y-6" aria-label="Loading owner dashboard">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-10 text-center">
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
            <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
              <h2 className="text-lg font-bold text-slate-900">Your rooms</h2>
            </div>
            {rooms.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <FiHome className="mx-auto mb-3 size-8 text-slate-400" aria-hidden="true" />
                <p className="font-semibold text-slate-900">No rooms yet</p>
                <p className="mt-1 text-sm text-slate-500">Add your first room to start accepting bookings.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Room</th>
                      <th className="px-4 py-3 font-semibold">Type</th>
                      <th className="px-4 py-3 font-semibold">Price/night</th>
                      <th className="px-4 py-3 font-semibold">Capacity</th>
                      <th className="px-4 py-3 font-semibold">Availability</th>
                      <th className="px-6 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rooms.map((room) => (
                      <tr key={room.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            {room.image_url ? (
                              <img src={room.image_url} alt="" className="size-12 rounded-lg object-cover" />
                            ) : (
                              <div className="grid size-12 place-items-center rounded-lg bg-slate-100 text-slate-400">
                                <FiHome aria-hidden="true" />
                              </div>
                            )}
                            <span className="font-semibold text-slate-900">{room.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-sm capitalize text-slate-600">{room.type}</td>
                        <td className="px-4 py-4 text-sm font-semibold text-slate-800">{formatCurrency(room.price_per_night)}</td>
                        <td className="px-4 py-4 text-sm text-slate-600">{room.capacity} guests</td>
                        <td className="px-4 py-4">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={room.is_available}
                            aria-label={`Set ${room.name} ${room.is_available ? 'unavailable' : 'available'}`}
                            disabled={availabilityId === room.id}
                            onClick={() => handleAvailability(room)}
                            className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-60 ${room.is_available ? 'bg-emerald-500' : 'bg-slate-300'}`}
                          >
                            <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform ${room.is_available ? 'left-5' : 'left-0.5'}`} />
                          </button>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(room)}
                              aria-label={`Edit ${room.name}`}
                              className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:border-primary hover:text-primary"
                            >
                              <FiEdit2 aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingRoom(room)
                                setDeleteModalOpen(true)
                              }}
                              aria-label={`Delete ${room.name}`}
                              className="grid size-9 place-items-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                            >
                              <FiTrash2 aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
              <h2 className="text-lg font-bold text-slate-900">Incoming bookings</h2>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                Status
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-blue-100"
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
                <table className="w-full min-w-[820px] text-left">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Guest</th>
                      <th className="px-4 py-3 font-semibold">Room</th>
                      <th className="px-4 py-3 font-semibold">Dates</th>
                      <th className="px-4 py-3 font-semibold">Total</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-6 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bookings.map((booking) => (
                      <tr key={booking.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-4">
                          <p className="font-semibold text-slate-900">{booking.customer?.name || 'Guest'}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{booking.customer?.email || '—'}</p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-sm font-semibold text-slate-800">{booking.room?.name || 'Room'}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{booking.room?.hotel?.name || '—'}</p>
                        </td>
                        <td className="px-4 py-4 text-sm text-slate-600">
                          {formatDate(booking.check_in)} – {formatDate(booking.check_out)}
                        </td>
                        <td className="px-4 py-4 text-sm font-semibold text-slate-800">{formatCurrency(booking.total_price)}</td>
                        <td className="px-4 py-4"><StatusBadge status={booking.status} /></td>
                        <td className="px-6 py-4">
                          {booking.status === 'pending' && (
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                disabled={actionId === booking.id}
                                onClick={() => handleBookingAction(booking, 'confirm')}
                                className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                disabled={actionId === booking.id}
                                onClick={() => handleBookingAction(booking, 'reject')}
                                className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {roomModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="room-modal-title" className="my-8 w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <h2 id="room-modal-title" className="text-xl font-bold text-slate-900">
                {editingRoom ? 'Edit room' : 'Add room'}
              </h2>
              <button type="button" onClick={closeRoomModal} disabled={saving} aria-label="Close room form" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <FiX className="size-5" />
              </button>
            </div>

            <form onSubmit={handleRoomSubmit} className="p-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="sm:col-span-2 text-sm font-semibold text-slate-700">
                  Room name
                  <input
                    required
                    value={form.name}
                    onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal text-slate-900 outline-none focus:border-primary focus:ring-2 focus:ring-blue-100"
                    placeholder="Ocean View Deluxe"
                  />
                </label>

                <label className="text-sm font-semibold text-slate-700">
                  Room type
                  <select
                    value={form.type}
                    onChange={(event) => setForm((current) => ({ ...current, type: event.target.value }))}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal text-slate-900 outline-none focus:border-primary focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="standard">Standard</option>
                    <option value="deluxe">Deluxe</option>
                    <option value="executive">Executive</option>
                    <option value="suite">Suite</option>
                    <option value="cabin">Cabin</option>
                  </select>
                </label>

                <label className="text-sm font-semibold text-slate-700">
                  Hotel ID
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.hotel_id}
                    onChange={(event) => setForm((current) => ({ ...current, hotel_id: event.target.value }))}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal text-slate-900 outline-none focus:border-primary focus:ring-2 focus:ring-blue-100"
                  />
                </label>

                <label className="text-sm font-semibold text-slate-700">
                  Price per night
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.price_per_night}
                    onChange={(event) => setForm((current) => ({ ...current, price_per_night: event.target.value }))}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal text-slate-900 outline-none focus:border-primary focus:ring-2 focus:ring-blue-100"
                    placeholder="3500"
                  />
                </label>

                <label className="text-sm font-semibold text-slate-700">
                  Capacity
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.capacity}
                    onChange={(event) => setForm((current) => ({ ...current, capacity: event.target.value }))}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal text-slate-900 outline-none focus:border-primary focus:ring-2 focus:ring-blue-100"
                  />
                </label>

                <fieldset className="sm:col-span-2">
                  <legend className="text-sm font-semibold text-slate-700">Facilities</legend>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {facilitiesOptions.map((facility) => (
                      <label key={facility.value} className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                        <input
                          type="checkbox"
                          checked={form.facilities.includes(facility.value)}
                          onChange={() => toggleFacility(facility.value)}
                          className="size-4 rounded border-slate-300 text-primary focus:ring-primary"
                        />
                        {facility.label}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="sm:col-span-2">
                  <span className="text-sm font-semibold text-slate-700">Room image</span>
                  <label className="mt-2 flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600 hover:border-primary">
                    <FiUpload className="size-5 text-primary" aria-hidden="true" />
                    <span>{form.image?.name || (form.image_url ? 'Replace current image' : 'Choose an image')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0] || null
                        setForm((current) => ({ ...current, image: file }))
                      }}
                    />
                  </label>
                </div>

                <label className="flex items-center gap-3 sm:col-span-2 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.is_available}
                    onChange={(event) => setForm((current) => ({ ...current, is_available: event.target.checked }))}
                    className="size-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  Available for booking
                </label>
              </div>

              <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-5">
                <button type="button" onClick={closeRoomModal} disabled={saving} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
                  {saving ? 'Saving...' : editingRoom ? 'Save changes' : 'Add room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteModalOpen && deletingRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="delete-room-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 id="delete-room-title" className="text-xl font-bold text-slate-900">Delete room?</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              <span className="font-semibold text-slate-900">{deletingRoom.name}</span> will be permanently removed.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setDeleteModalOpen(false)
                  setDeletingRoom(null)
                }}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button type="button" disabled={saving} onClick={handleDelete} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60">
                {saving ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
