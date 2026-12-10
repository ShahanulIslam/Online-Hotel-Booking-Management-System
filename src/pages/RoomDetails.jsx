import { useParams } from 'react-router-dom'

export default function RoomDetails() {
  const { id } = useParams()
  return <main className="mx-auto min-h-[65vh] max-w-7xl px-4 py-16 sm:px-6 lg:px-8"><h1 className="text-3xl font-bold text-slate-900">Room Details {id}</h1></main>
}
