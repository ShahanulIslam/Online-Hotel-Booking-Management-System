import { FiInstagram, FiLinkedin, FiTwitter } from 'react-icons/fi'
import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-950 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
        <div>
          <Link to="/" className="text-xl font-bold text-white">HotelBooking</Link>
          <p className="mt-3 max-w-sm text-sm leading-6 text-slate-400">
            Discover comfortable stays and manage hotel reservations from one simple platform.
          </p>
        </div>
        <div>
          <h3 className="font-semibold text-white">Explore</h3>
          <div className="mt-3 flex flex-col gap-2 text-sm">
            <Link className="hover:text-white" to="/">Home</Link>
            <Link className="hover:text-white" to="/rooms">Rooms</Link>
            <Link className="hover:text-white" to="/login">Sign in</Link>
            <Link className="hover:text-white" to="/register">Create account</Link>
          </div>
        </div>
        <div>
          <h3 className="font-semibold text-white">Support</h3>
          <div className="mt-3 flex flex-col gap-2 text-sm text-slate-400">
            <a className="hover:text-white" href="mailto:support@hotelbooking.test">Support center</a>
            <a className="hover:text-white" href="mailto:support@hotelbooking.test">Contact us</a>
            <span>+1 555 010 2026</span>
          </div>
        </div>
        <div>
          <h3 className="font-semibold text-white">Follow us</h3>
          <div className="mt-3 flex gap-3">
            <a href="#" aria-label="Twitter" className="grid h-10 w-10 place-items-center rounded-full border border-slate-700 text-slate-300 transition hover:border-primary hover:bg-primary hover:text-white"><FiTwitter /></a>
            <a href="#" aria-label="Instagram" className="grid h-10 w-10 place-items-center rounded-full border border-slate-700 text-slate-300 transition hover:border-primary hover:bg-primary hover:text-white"><FiInstagram /></a>
            <a href="#" aria-label="LinkedIn" className="grid h-10 w-10 place-items-center rounded-full border border-slate-700 text-slate-300 transition hover:border-primary hover:bg-primary hover:text-white"><FiLinkedin /></a>
          </div>
        </div>
      </div>
      <div className="border-t border-slate-800 py-5 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} HotelBooking. All rights reserved.
      </div>
    </footer>
  )
}
