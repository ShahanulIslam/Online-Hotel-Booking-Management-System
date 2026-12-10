import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-950 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-3 lg:px-8">
        <div>
          <h2 className="text-xl font-bold text-white">HotelBooking</h2>
          <p className="mt-3 max-w-sm text-sm leading-6">
            Discover comfortable stays and manage hotel reservations from one simple platform.
          </p>
        </div>
        <div>
          <h3 className="font-semibold text-white">Explore</h3>
          <div className="mt-3 flex flex-col gap-2 text-sm">
            <Link className="hover:text-white" to="/">Home</Link>
            <Link className="hover:text-white" to="/rooms">Rooms</Link>
          </div>
        </div>
        <div>
          <h3 className="font-semibold text-white">Contact</h3>
          <p className="mt-3 text-sm">support@hotelbooking.test</p>
          <p className="mt-1 text-sm">+1 555 010 2026</p>
        </div>
      </div>
      <div className="border-t border-slate-800 py-5 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} HotelBooking. All rights reserved.
      </div>
    </footer>
  )
}
