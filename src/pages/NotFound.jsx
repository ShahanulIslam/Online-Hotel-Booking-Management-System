import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="text-7xl font-bold text-primary">404</p>
      <h1 className="mt-4 text-2xl font-bold text-slate-900">Page not found</h1>
      <Link to="/" className="mt-6 rounded-full bg-primary px-6 py-3 font-semibold text-white hover:bg-blue-700">Return home</Link>
    </main>
  )
}
