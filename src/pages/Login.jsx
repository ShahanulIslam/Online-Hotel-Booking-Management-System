import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { assets } from '../assets/assets.js'
import { useAuth } from '../context/AuthContext.jsx'

function getApiError(error) {
  const payload = error?.response?.data || error
  const apiError = payload?.error || payload
  const details = Array.isArray(apiError?.details) ? apiError.details : []

  return {
    message: apiError?.message || payload?.message || error?.message || 'Unable to log in. Please try again.',
    details,
  }
}

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, isAuthenticated, user } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (isAuthenticated) {
      const from = location.state?.from?.pathname
      const dashboardPath = user?.role === 'owner'
        ? '/owner'
        : user?.role === 'admin'
          ? '/admin'
          : (from || '/dashboard')
      navigate(dashboardPath, { replace: true })
    }
  }, [isAuthenticated, location.state, navigate, user?.role])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: '' }))
    setApiError('')
  }

  function validate() {
    const errors = {}
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      errors.email = 'Enter a valid email address'
    }
    if (!form.password) {
      errors.password = 'Password is required'
    }
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!validate()) return

    setSubmitting(true)
    setApiError('')
    try {
      const loggedInUser = await login({
        email: form.email.trim(),
        password: form.password,
      })
      toast.success('Welcome back!')
      const from = location.state?.from?.pathname
      const dashboardPath = loggedInUser.role === 'owner'
        ? '/owner'
        : loggedInUser.role === 'admin'
          ? '/admin'
          : (from || '/dashboard')
      navigate(dashboardPath, { replace: true })
    } catch (error) {
      const parsedError = getApiError(error)
      const detailsByField = parsedError.details.reduce((result, detail) => {
        if (detail?.field) result[detail.field] = detail.message
        return result
      }, {})
      setFieldErrors((current) => ({ ...current, ...detailsByField }))
      setApiError(parsedError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-[70vh] lg:grid-cols-2">
      <section className="hidden overflow-hidden lg:block">
        <img
          src={assets.heroImage}
          alt="Luxury hotel room"
          className="h-full max-h-[calc(100vh-80px)] w-full object-cover"
        />
      </section>

      <section className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-primary">Welcome back</p>
            <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">Sign in to your account</h1>
            <p className="mt-3 text-slate-500">Manage bookings or hotels from one place.</p>
          </div>

          {apiError && (
            <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {apiError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label htmlFor="login-email" className="mb-2 block text-sm font-semibold text-slate-700">Email address</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="you@example.com"
              />
              {fieldErrors.email && <p id="login-email-error" className="mt-1.5 text-sm text-red-600">{fieldErrors.email}</p>}
            </div>

            <div>
              <label htmlFor="login-password" className="mb-2 block text-sm font-semibold text-slate-700">Password</label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={form.password}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="Enter your password"
              />
              {fieldErrors.password && <p id="login-password-error" className="mt-1.5 text-sm text-red-600">{fieldErrors.password}</p>}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center rounded-lg bg-primary px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Signing in...
                </>
              ) : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-semibold text-primary hover:text-blue-700">Create account</Link>
          </p>
        </div>
      </section>
    </main>
  )
}
