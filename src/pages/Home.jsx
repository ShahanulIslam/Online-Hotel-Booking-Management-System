import { useEffect, useState } from 'react'
import { FiArrowRight, FiCalendar, FiMapPin, FiSearch, FiStar, FiUsers } from 'react-icons/fi'
import { Link, useNavigate } from 'react-router-dom'
import { assets, exclusiveOffers, testimonials } from '../assets/assets.js'
import { getRooms } from '../services/api.js'

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="mx-auto mb-9 max-w-2xl text-center">
      {eyebrow && <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>}
      <h2 className="font-playfair text-3xl font-semibold text-slate-950 sm:text-4xl">{title}</h2>
      {description && <p className="mt-3 text-slate-500">{description}</p>}
    </div>
  )
}

function RoomCard({ room }) {
  const hotel = room.hotel

  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative aspect-[4/3] overflow-hidden">
        <img src={room.image_url} alt={room.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        {room.type && (
          <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-bold uppercase tracking-wide text-slate-700 shadow">
            {room.type}
          </span>
        )}
      </div>
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{room.name}</h3>
            {hotel?.city && (
              <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
                <FiMapPin size={14} /> {hotel.city}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-lg font-bold text-primary">₹{room.price_per_night.toLocaleString()}</p>
            <p className="text-xs text-slate-500">/ night</p>
          </div>
        </div>
        <Link
          to={`/rooms/${room.id}`}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-primary hover:text-primary"
        >
          View room <FiArrowRight />
        </Link>
      </div>
    </article>
  )
}

function OfferCard({ offer }) {
  return (
    <article className="group relative min-h-72 overflow-hidden rounded-2xl">
      <img src={offer.image} alt={offer.title} className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-6 text-white">
        <span className="mb-3 inline-block rounded-full bg-secondary px-3 py-1 text-xs font-bold text-slate-950">
          {offer.priceOff}% OFF
        </span>
        <h3 className="text-xl font-bold">{offer.title}</h3>
        <p className="mt-2 text-sm leading-6 text-white/80">{offer.description}</p>
        <p className="mt-3 text-xs font-semibold text-white/70">Expires {offer.expiryDate}</p>
      </div>
    </article>
  )
}

function TestimonialCard({ testimonial }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex gap-1 text-secondary" aria-label={`${testimonial.rating} out of 5 stars`}>
        {Array.from({ length: 5 }, (_, index) => (
          <FiStar key={index} fill={index < testimonial.rating ? 'currentColor' : 'none'} />
        ))}
      </div>
      <p className="leading-7 text-slate-600">&ldquo;{testimonial.review}&rdquo;</p>
      <div className="mt-5 flex items-center gap-3">
        <img src={testimonial.image} alt="" className="h-11 w-11 rounded-full object-cover" />
        <div>
          <p className="font-bold text-slate-900">{testimonial.name}</p>
          <p className="text-sm text-slate-500">{testimonial.address}</p>
        </div>
      </div>
    </article>
  )
}

export default function Home() {
  const navigate = useNavigate()
  const [rooms, setRooms] = useState([])
  const [loadingRooms, setLoadingRooms] = useState(true)
  const [search, setSearch] = useState({
    destination: '',
    checkIn: '',
    checkOut: '',
    guests: '1',
  })
  const [searchError, setSearchError] = useState('')
  const [email, setEmail] = useState('')
  const [newsletterMessage, setNewsletterMessage] = useState('')

  useEffect(() => {
    let active = true

    async function loadFeaturedRooms() {
      try {
        const response = await getRooms({ limit: 4 })
        if (active) setRooms(response.data?.rooms || [])
      } catch {
        if (active) setRooms([])
      } finally {
        if (active) setLoadingRooms(false)
      }
    }

    loadFeaturedRooms()
    return () => {
      active = false
    }
  }, [])

  function updateSearch(event) {
    setSearch((current) => ({ ...current, [event.target.name]: event.target.value }))
    setSearchError('')
  }

  function handleSearch(event) {
    event.preventDefault()
    if (search.checkIn && search.checkOut && search.checkOut <= search.checkIn) {
      setSearchError('Check-out must be after check-in.')
      return
    }

    const params = new URLSearchParams()
    if (search.destination.trim()) params.set('destination', search.destination.trim())
    if (search.checkIn) params.set('check_in', search.checkIn)
    if (search.checkOut) params.set('check_out', search.checkOut)
    if (search.guests) params.set('guests', search.guests)
    navigate(`/rooms${params.toString() ? `?${params.toString()}` : ''}`)
  }

  function handleNewsletter(event) {
    event.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setNewsletterMessage('Enter a valid email address.')
      return
    }
    setNewsletterMessage('You are subscribed!')
    setEmail('')
  }

  const today = new Date().toISOString().split('T')[0]

  return (
    <main className="bg-white">
      <section className="relative flex min-h-[620px] items-center overflow-hidden bg-slate-950">
        <img src={assets.heroImage} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/55 to-slate-950/20" />
        <div className="relative mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl text-white">
            <p className="mb-4 text-sm font-bold uppercase tracking-[0.22em] text-secondary">Discover your next stay</p>
            <h1 className="font-playfair text-4xl leading-tight sm:text-5xl lg:text-6xl">
              Find a stay worth <span className="italic text-secondary">remembering</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/80 sm:text-lg">
              Explore handpicked hotels and rooms for unforgettable trips, from quiet retreats to vibrant city escapes.
            </p>
          </div>

          <form onSubmit={handleSearch} noValidate className="mt-9 rounded-2xl bg-white p-3 shadow-2xl lg:flex lg:items-end lg:gap-2">
            <label className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 lg:border-r lg:border-slate-200">
              <FiMapPin className="shrink-0 text-primary" size={20} />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">Destination</span>
                <input name="destination" value={search.destination} onChange={updateSearch} placeholder="City or hotel" className="mt-1 w-full border-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400" />
              </span>
            </label>
            <label className="flex flex-1 items-center gap-3 border-t border-slate-100 px-3 py-3 lg:border-t-0 lg:border-r lg:border-slate-200">
              <FiCalendar className="shrink-0 text-primary" size={20} />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">Check-in</span>
                <input name="checkIn" type="date" min={today} value={search.checkIn} onChange={updateSearch} className="mt-1 w-full border-0 bg-transparent text-sm text-slate-900 outline-none" />
              </span>
            </label>
            <label className="flex flex-1 items-center gap-3 border-t border-slate-100 px-3 py-3 lg:border-t-0 lg:border-r lg:border-slate-200">
              <FiCalendar className="shrink-0 text-primary" size={20} />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">Check-out</span>
                <input name="checkOut" type="date" min={search.checkIn || today} value={search.checkOut} onChange={updateSearch} className="mt-1 w-full border-0 bg-transparent text-sm text-slate-900 outline-none" />
              </span>
            </label>
            <label className="flex flex-1 items-center gap-3 border-t border-slate-100 px-3 py-3 lg:border-t-0">
              <FiUsers className="shrink-0 text-primary" size={20} />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">Guests</span>
                <select name="guests" value={search.guests} onChange={updateSearch} className="mt-1 w-full border-0 bg-transparent text-sm text-slate-900 outline-none">
                  {[1, 2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count} {count === 1 ? 'guest' : 'guests'}</option>)}
                </select>
              </span>
            </label>
            <button type="submit" className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 font-bold text-white transition hover:bg-blue-700 lg:mt-0 lg:w-auto">
              <FiSearch /> Search
            </button>
          </form>
          {searchError && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-700">{searchError}</p>}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <SectionHeading eyebrow="Featured stays" title="Rooms guests love" description="Comfortable spaces with thoughtful amenities, selected from our most popular properties." />
        {loadingRooms ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="h-80 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : rooms.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {rooms.map((room) => <RoomCard key={room.id} room={room} />)}
          </div>
        ) : (
          <p className="rounded-xl border border-slate-200 bg-slate-50 py-10 text-center text-slate-500">Featured rooms are currently unavailable.</p>
        )}
        <div className="mt-8 text-center">
          <Link to="/rooms" className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-6 py-3 font-semibold text-slate-800 transition hover:border-primary hover:text-primary">
            Explore all rooms <FiArrowRight />
          </Link>
        </div>
      </section>

      <section className="bg-slate-50 py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Special offers" title="Exclusive deals" description="Save more on stays that turn an ordinary trip into an exceptional experience." />
          <div className="grid gap-6 md:grid-cols-3">
            {exclusiveOffers.map((offer) => <OfferCard key={offer._id} offer={offer} />)}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <SectionHeading eyebrow="Guest stories" title="What travelers say" description="Real experiences from guests who found their perfect stay." />
        <div className="grid gap-6 md:grid-cols-3">
          {testimonials.map((testimonial) => <TestimonialCard key={testimonial.id} testimonial={testimonial} />)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-20">
        <div className="overflow-hidden rounded-3xl bg-brand-dark px-6 py-10 text-white sm:px-10 lg:flex lg:items-center lg:justify-between lg:px-14">
          <div className="max-w-xl">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-secondary">Stay in the know</p>
            <h2 className="mt-2 font-playfair text-3xl font-semibold sm:text-4xl">Get offers straight to your inbox</h2>
            <p className="mt-3 text-sm leading-6 text-white/70">Subscribe for seasonal deals, new properties, and travel inspiration.</p>
          </div>
          <form onSubmit={handleNewsletter} noValidate className="mt-6 flex max-w-lg flex-col gap-3 sm:flex-row lg:mt-0 lg:w-[430px]">
            <input
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setNewsletterMessage('')
              }}
              aria-label="Email address"
              placeholder="you@example.com"
              className="min-w-0 flex-1 rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-white outline-none placeholder:text-white/50 focus:border-secondary"
            />
            <button type="submit" className="rounded-lg bg-secondary px-5 py-3 font-bold text-slate-950 transition hover:bg-amber-300">
              Subscribe
            </button>
          </form>
          {newsletterMessage && <p role="status" className="mt-3 text-sm font-semibold text-secondary lg:hidden">{newsletterMessage}</p>}
        </div>
        {newsletterMessage && (
          <p role="status" className="mt-3 hidden text-right text-sm font-semibold text-primary lg:block">{newsletterMessage}</p>
        )}
      </section>
    </main>
  )
}
