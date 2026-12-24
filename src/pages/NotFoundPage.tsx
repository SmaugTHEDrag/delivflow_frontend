import { Link } from 'react-router-dom'

function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center bg-[#F5F8FC] px-6 text-center">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Page not found</h1>
      <p className="mt-3 text-sm text-slate-500">
        The page you are looking for does not exist.
      </p>
      <Link className="mt-6 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700" to="/">
        Return home
      </Link>
    </main>
  )
}

export default NotFoundPage
