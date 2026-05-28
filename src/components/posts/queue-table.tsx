import { RedditPost } from '@/lib/types'
import { Clock } from 'lucide-react'

interface Props {
  posts: RedditPost[]
  loading: boolean
}

export default function QueueTable({ posts, loading }: Props) {
  if (loading) return <Skeleton />

  if (posts.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
        <Clock className="w-8 h-8 text-gray-200 mx-auto mb-2" />
        <p className="text-sm text-gray-400">No posts in queue</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b border-gray-100">
          <tr>
            {['Subreddit', 'Title', 'Window (UTC)', 'Date', 'Attempts'].map(h => (
              <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {posts.map(p => (
            <tr key={p.id} className="hover:bg-gray-50 transition-colors">
              <td className="px-4 py-3 font-medium text-orange-600">r/{p.subreddit}</td>
              <td className="px-4 py-3 text-gray-800 max-w-[260px] truncate" title={p.title}>{p.title}</td>
              <td className="px-4 py-3 text-gray-500 font-mono text-xs">{p.earliest_time}–{p.latest_time}</td>
              <td className="px-4 py-3 text-gray-500 text-xs">{p.scheduled_date ?? 'any day'}</td>
              <td className="px-4 py-3 text-gray-500">{p.attempt_count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Skeleton() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
      {[1, 2, 3].map(i => (
        <div key={i} className="h-10 bg-gray-100 rounded-lg animate-pulse" />
      ))}
    </div>
  )
}
