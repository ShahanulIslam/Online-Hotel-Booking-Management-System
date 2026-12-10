import { FiMapPin } from 'react-icons/fi'
import { Link } from 'react-router-dom'

export default function RoomCard({ room }) {
  const hotel = room.hotel

  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative aspect-[4/3] overflow-hidden">
        <img
          src={room.image_url}
          alt={room.name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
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
          className="mt-5 flex w-full items-center justify-center rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-primary hover:text-primary"
        >
          View room
        </Link>
      </div>
    </article>
  )
}
