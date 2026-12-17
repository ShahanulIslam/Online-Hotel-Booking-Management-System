import { useEffect, useState } from 'react'
import { FiMenu, FiX } from 'react-icons/fi'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { user, isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const dashboardPath = user?.role === 'owner'
    ? '/owner'
    : user?.role === 'admin'
      ? '/admin'
      : '/dashboard'
  const navLinks = [
    { label: 'Home', to: '/' },
    { label: 'Rooms', to: '/rooms' },
  ]

  function handleLogout() {
    logout()
    setIsMenuOpen(false)
    navigate('/login')
  }

  const linkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors ${isActive ? 'text-primary' : isScrolled ? 'text-slate-700 hover:text-primary' : 'text-white/90 hover:text-white'}`

  return (
    <nav className={`sticky top-0 z-50 w-full transition-all ${isScrolled ? 'border-b border-slate-200 bg-white/95 py-3 shadow-sm backdrop-blur' : 'bg-slate-950 py-5'}`}>
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold text-white">
          <span className={`grid h-9 w-9 place-items-center rounded-xl ${isScrolled ? 'bg-primary text-white' : 'bg-white text-slate-950'}`}>HB</span>
          <span className={isScrolled ? 'text-slate-900' : 'text-white'}>HotelBooking</span>
        </Link>

        <div className="hidden items-center gap-7 md:flex">
          {navLinks.map((link) => (
            <NavLink key={link.to} to={link.to} className={linkClass}>{link.label}</NavLink>
          ))}
          {isAuthenticated && (
            <NavLink to={dashboardPath} className={linkClass}>Dashboard</NavLink>
          )}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              <span className={`hidden text-sm lg:block ${isScrolled ? 'text-slate-600' : 'text-white/80'}`}>
                {user?.name}
              </span>
              <button onClick={handleLogout} className="rounded-full border border-slate-300 px-5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100">
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className={`px-4 py-2 text-sm font-semibold ${isScrolled ? 'text-slate-700' : 'text-white'}`}>Login</Link>
              <Link to="/register" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Register</Link>
            </>
          )}
        </div>

        <button type="button" aria-label="Toggle menu" onClick={() => setIsMenuOpen((open) => !open)} className={`grid h-10 w-10 place-items-center rounded-lg md:hidden ${isScrolled ? 'text-slate-900' : 'text-white'}`}>
          {isMenuOpen ? <FiX size={24} /> : <FiMenu size={24} />}
        </button>
      </div>

      {isMenuOpen && (
        <div className="absolute left-0 top-full w-full border-t border-slate-200 bg-white px-4 py-5 shadow-lg md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-4">
            {navLinks.map((link) => (
              <Link key={link.to} to={link.to} onClick={() => setIsMenuOpen(false)} className="font-medium text-slate-700">{link.label}</Link>
            ))}
            {isAuthenticated ? (
              <>
                <Link to={dashboardPath} onClick={() => setIsMenuOpen(false)} className="font-medium text-slate-700">Dashboard</Link>
                <button onClick={handleLogout} className="mt-2 rounded-lg bg-slate-900 px-4 py-3 font-semibold text-white">Logout</button>
              </>
            ) : (
              <div className="flex gap-3">
                <Link to="/login" onClick={() => setIsMenuOpen(false)} className="flex-1 rounded-lg border border-slate-300 px-4 py-3 text-center font-semibold text-slate-700">Login</Link>
                <Link to="/register" onClick={() => setIsMenuOpen(false)} className="flex-1 rounded-lg bg-primary px-4 py-3 text-center font-semibold text-white">Register</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  )
}
