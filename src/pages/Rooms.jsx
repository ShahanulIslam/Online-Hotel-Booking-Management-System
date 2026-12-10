import { useEffect, useState } from 'react'
import { FiFilter, FiSearch, FiX } from 'react-icons/fi'
import { useSearchParams } from 'react-router-dom'
import RoomCard from '../components/RoomCard.jsx'
import { getRooms } from '../services/api.js'

const MIN_PRICE = 1000
const MAX_PRICE = 6000

const facilities = [
  { value: 'wifi', label: 'Wi-Fi' },
  { value: 'ac', label: 'Air conditioning' },
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'tv', label: 'TV' },
  { value: 'balcony', label: 'Balcony' },
]

export default function Rooms() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [rooms, setRooms] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 9, total: 0, total_pages: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  const keyword = searchParams.get('keyword') || searchParams.get('destination') || ''
  const minPrice = Number(searchParams.get('min_price') || MIN_PRICE)
  const maxPrice = Number(searchParams.get('max_price') || MAX_PRICE)
  const facilitiesParam = searchParams.get('facilities') || ''
  const selectedFacilities = facilitiesParam.split(',').filter(Boolean)
  const sort = searchParams.get('sort') || ''
  const page = Number(searchParams.get('page') || 1)
  const capacity = searchParams.get('guests') || searchParams.get('capacity') || ''
  const checkIn = searchParams.get('check_in') || ''
  const checkOut = searchParams.get('check_out') || ''
  const destination = searchParams.get('destination') || ''

  useEffect(() => {
    let active = true

    async function loadRooms() {
      try {
        const requestedFacilities = facilitiesParam.split(',').filter(Boolean)
        const response = await getRooms({
          keyword: keyword || undefined,
          city: destination || undefined,
          minPrice: minPrice > MIN_PRICE ? minPrice : undefined,
          maxPrice: maxPrice < MAX_PRICE ? maxPrice : undefined,
          capacity: capacity || undefined,
          facilities: requestedFacilities.length ? requestedFacilities : undefined,
          check_in: checkIn || undefined,
          check_out: checkOut || undefined,
          sort: sort || undefined,
          page,
          limit: 9,
        })
        if (!active) return
        setRooms(response.data?.rooms || [])
        setPagination(response.data?.pagination || { page, limit: 9, total: 0, total_pages: 0 })
      } catch (requestError) {
        if (!active) return
        const message = requestError?.error?.message || requestError?.message || 'Unable to load rooms.'
        setError(message)
        setRooms([])
      } finally {
        if (active) setLoading(false)
      }
    }

    loadRooms()
    return () => {
      active = false
    }
  }, [keyword, minPrice, maxPrice, capacity, facilitiesParam, sort, page, checkIn, checkOut, destination, retryCount])

  function updateParam(name, value, resetPage = true) {
    const next = new URLSearchParams(searchParams)
    if (value === '' || value === null || value === undefined) next.delete(name)
    else next.set(name, String(value))
    if (resetPage) next.delete('page')
    setLoading(true)
    setError('')
    setSearchParams(next)
  }

  function toggleFacility(value) {
    const nextFacilities = selectedFacilities.includes(value)
      ? selectedFacilities.filter((item) => item !== value)
      : [...selectedFacilities, value]
    updateParam('facilities', nextFacilities.join(','))
  }

  function updateKeyword(value) {
    const next = new URLSearchParams(searchParams)
    next.delete('destination')
    if (value) next.set('keyword', value)
    else next.delete('keyword')
    next.delete('page')
    setLoading(true)
    setError('')
    setSearchParams(next)
  }

  function clearFilters() {
    setLoading(true)
    setError('')
    setSearchParams({})
  }

  function changePage(nextPage) {
    updateParam('page', String(nextPage), false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const filterControls = (
    <div className="space-y-7">
      <div>
        <label htmlFor="room-keyword" className="mb-2 block text-sm font-semibold text-slate-800">Keyword</label>
        <div className="relative">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            id="room-keyword"
            type="search"
            value={keyword}
            onChange={(event) => updateKeyword(event.target.value)}
            placeholder="Room or city"
            className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-800">Price range</p>
          <p className="text-xs font-semibold text-slate-500">₹{minPrice.toLocaleString()} - ₹{maxPrice.toLocaleString()}</p>
        </div>
        <label className="block text-xs text-slate-500" htmlFor="min-price">Minimum</label>
        <input
          id="min-price"
          type="range"
          min={MIN_PRICE}
          max={MAX_PRICE}
          step={100}
          value={minPrice}
          onChange={(event) => updateParam('min_price', String(Math.min(Number(event.target.value), maxPrice - 100)))}
          className="mb-3 w-full accent-primary"
        />
        <label className="block text-xs text-slate-500" htmlFor="max-price">Maximum</label>
        <input
          id="max-price"
          type="range"
          min={MIN_PRICE}
          max={MAX_PRICE}
          step={100}
          value={maxPrice}
          onChange={(event) => updateParam('max_price', String(Math.max(Number(event.target.value), minPrice + 100)))}
          className="w-full accent-primary"
        />
      </div>

      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-slate-800">Facilities</legend>
        <div className="space-y-3">
          {facilities.map((facility) => (
            <label key={facility.value} className="flex cursor-pointer items-center gap-3 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={selectedFacilities.includes(facility.value)}
                onChange={() => toggleFacility(facility.value)}
                className="h-4 w-4 rounded border-slate-300 accent-primary"
              />
              {facility.label}
            </label>
          ))}
        </div>
      </fieldset>

      <button type="button" onClick={clearFilters} className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-primary hover:text-primary">
        Clear filters
      </button>
    </div>
  )

  const pageNumbers = Array.from(
    { length: pagination.total_pages },
    (_, index) => index + 1,
  ).filter((number) => number === 1 || number === pagination.total_pages || Math.abs(number - pagination.page) <= 1)

  return (
    <main className="mx-auto min-h-[70vh] max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-primary">Find your stay</p>
          <h1 className="text-3xl font-bold text-slate-950 sm:text-4xl">Available rooms</h1>
          <p className="mt-2 text-sm text-slate-500">
            {loading ? 'Searching available stays...' : `${pagination.total} room${pagination.total === 1 ? '' : 's'} found`}
          </p>
        </div>
        <button type="button" onClick={() => setFiltersOpen(true)} className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 lg:hidden">
          <FiFilter /> Filters
        </button>
      </div>

      <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="hidden h-fit rounded-2xl border border-slate-200 bg-white p-5 lg:block">
          {filterControls}
        </aside>

        <div className="min-w-0">
          <div className="mb-5 flex items-center justify-end">
            <label className="flex items-center gap-2 text-sm text-slate-600">
              Sort by
              <select value={sort} onChange={(event) => updateParam('sort', event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-primary">
                <option value="">Recommended</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
              </select>
            </label>
          </div>

          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="aspect-[4/3] animate-pulse bg-slate-200" />
                  <div className="space-y-3 p-5">
                    <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
                    <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
                    <div className="h-10 w-full animate-pulse rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-6 py-12 text-center">
              <p className="font-semibold text-red-700">{error}</p>
              <button type="button" onClick={() => {
                setLoading(true)
                setError('')
                setRetryCount((count) => count + 1)
              }} className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white">Try again</button>
            </div>
          ) : rooms.length ? (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {rooms.map((room) => <RoomCard key={room.id} room={room} />)}
              </div>
              {pagination.total_pages > 1 && (
                <nav aria-label="Room pagination" className="mt-8 flex flex-wrap items-center justify-center gap-2">
                  <button type="button" disabled={pagination.page <= 1} onClick={() => changePage(pagination.page - 1)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40">Previous</button>
                  {pageNumbers.map((number, index) => (
                    <span key={number} className="flex items-center gap-2">
                      {index > 0 && number - pageNumbers[index - 1] > 1 && <span className="text-slate-400">...</span>}
                      <button type="button" aria-current={number === pagination.page ? 'page' : undefined} onClick={() => changePage(number)} className={`h-10 min-w-10 rounded-lg px-3 text-sm font-semibold ${number === pagination.page ? 'bg-primary text-white' : 'border border-slate-300 text-slate-700 hover:border-primary hover:text-primary'}`}>
                        {number}
                      </button>
                    </span>
                  ))}
                  <button type="button" disabled={pagination.page >= pagination.total_pages} onClick={() => changePage(pagination.page + 1)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40">Next</button>
                </nav>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-6 py-16 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-slate-200 text-slate-500"><FiSearch size={24} /></div>
              <h2 className="mt-4 text-xl font-bold text-slate-900">No rooms match your filters</h2>
              <p className="mt-2 text-sm text-slate-500">Try changing the destination, price range, or facilities.</p>
              <button type="button" onClick={clearFilters} className="mt-5 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Reset filters</button>
            </div>
          )}
        </div>
      </div>

      {filtersOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button type="button" aria-label="Close filters" onClick={() => setFiltersOpen(false)} className="absolute inset-0 bg-slate-950/50" />
          <aside className="absolute right-0 top-0 h-full w-[min(340px,88vw)] overflow-y-auto bg-white p-5 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Filters</h2>
              <button type="button" aria-label="Close filters" onClick={() => setFiltersOpen(false)} className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-slate-700"><FiX /></button>
            </div>
            {filterControls}
          </aside>
        </div>
      )}
    </main>
  )
}
