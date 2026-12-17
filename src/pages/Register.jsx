import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useNavigate } from 'react-router-dom'
import { assets } from '../assets/assets.js'
import { useAuth } from '../context/AuthContext.jsx'

function getApiError(error) {
  const payload = error?.response?.data || error
  const apiError = payload?.error || payload
  const details = Array.isArray(apiError?.details) ? apiError.details : []

  return {
    message: apiError?.message || payload?.message || error?.message || 'Unable to create your account. Please try again.',
    details,
  }
}

export default function Register() {
  const navigate = useNavigate()
  const { register, isAuthenticated, user } = useAuth()
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'customer',
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (isAuthenticated) {
      navigate(user?.role === 'owner' ? '/owner' : '/dashboard', { replace: true })
    }
  }, [isAuthenticated, navigate, user?.role])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: '' }))
    setApiError('')
  }

  function validate() {
    const errors = {}
    if (form.name.trim().length < 2) errors.name = 'Name must be at least 2 characters'
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = 'Enter a valid email address'
    if (form.password.length < 8) {
      errors.password = 'Password must be at least 8 characters'
    } else if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      errors.password = 'Password must contain a letter and a number'
    } else if (form.password.length > 72) {
      errors.password = 'Password must be 72 characters or fewer'
    }
    if (form.confirmPassword !== form.password) errors.confirmPassword = 'Passwords do not match'
    if (!['customer', 'owner'].includes(form.role)) errors.role = 'Select a valid role'
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!validate()) return

    setSubmitting(true)
    setApiError('')
    try {
      const registeredUser = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      })
      toast.success('Account created successfully!')
      navigate(registeredUser.role === 'owner' ? '/owner' : '/dashboard', { replace: true })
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

  const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15'

  return (
    <main className="grid min-h-[70vh] lg:grid-cols-2">
      <section className="hidden overflow-hidden lg:block">
        <img
          src={assets.regImage}
          alt="Hotel reception"
          className="h-full max-h-[calc(100vh-80px)] w-full object-cover"
        />
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-6">
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-primary">Join us</p>
            <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">Create your account</h1>
            <p className="mt-2 text-slate-500">Choose how you want to use HotelBooking.</p>
          </div>

          {apiError && (
            <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {apiError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="register-name" className="mb-1.5 block text-sm font-semibold text-slate-700">Full name</label>
              <input id="register-name" name="name" type="text" autoComplete="name" value={form.name} onChange={handleChange} aria-invalid={Boolean(fieldErrors.name)} className={inputClass} placeholder="Your full name" />
              {fieldErrors.name && <p className="mt-1.5 text-sm text-red-600">{fieldErrors.name}</p>}
            </div>

            <div>
              <label htmlFor="register-email" className="mb-1.5 block text-sm font-semibold text-slate-700">Email address</label>
              <input id="register-email" name="email" type="email" autoComplete="email" value={form.email} onChange={handleChange} aria-invalid={Boolean(fieldErrors.email)} className={inputClass} placeholder="you@example.com" />
              {fieldErrors.email && <p className="mt-1.5 text-sm text-red-600">{fieldErrors.email}</p>}
            </div>

            <fieldset>
              <legend className="mb-2 block text-sm font-semibold text-slate-700">Account type</legend>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 'customer', label: 'Customer', description: 'Find and book rooms' },
                  { value: 'owner', label: 'Hotel owner', description: 'Manage hotels and rooms' },
                ].map((option) => (
                  <label key={option.value} className={`cursor-pointer rounded-lg border p-3 transition ${form.role === option.value ? 'border-primary bg-blue-50 ring-2 ring-primary/10' : 'border-slate-300 bg-white hover:border-slate-400'}`}>
                    <input type="radio" name="role" value={option.value} checked={form.role === option.value} onChange={handleChange} className="sr-only" />
                    <span className="block text-sm font-semibold text-slate-900">{option.label}</span>
                    <span className="mt-1 block text-xs text-slate-500">{option.description}</span>
                  </label>
                ))}
              </div>
              {fieldErrors.role && <p className="mt-1.5 text-sm text-red-600">{fieldErrors.role}</p>}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="register-password" className="mb-1.5 block text-sm font-semibold text-slate-700">Password</label>
                <input id="register-password" name="password" type="password" autoComplete="new-password" value={form.password} onChange={handleChange} aria-invalid={Boolean(fieldErrors.password)} className={inputClass} placeholder="Minimum 8 characters" />
                {fieldErrors.password && <p className="mt-1.5 text-sm text-red-600">{fieldErrors.password}</p>}
              </div>
              <div>
                <label htmlFor="register-confirm-password" className="mb-1.5 block text-sm font-semibold text-slate-700">Confirm</label>
                <input id="register-confirm-password" name="confirmPassword" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={handleChange} aria-invalid={Boolean(fieldErrors.confirmPassword)} className={inputClass} placeholder="Repeat password" />
                {fieldErrors.confirmPassword && <p className="mt-1.5 text-sm text-red-600">{fieldErrors.confirmPassword}</p>}
              </div>
            </div>

            <button type="submit" disabled={submitting} className="flex w-full items-center justify-center rounded-lg bg-primary px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? (
                <>
                  <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Creating account...
                </>
              ) : 'Create account'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-primary hover:text-blue-700">Sign in</Link>
          </p>
        </div>
      </section>
    </main>
  )
}
