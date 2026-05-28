import { RedditPost } from '@/lib/types'
import { formatDateTime } from '@/lib/utils'
import { ExternalLink, History } from 'lucide-react'

interface Props {
  posts: RedditPost[]
  loading: boolean
}

export default function HistoryTable({ posts, loading }: Props) {
  if (loading) return <Skeleton />

  if (posts.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
        <History className="w-8 h-8 text-gray-200 mx-auto mb-2" />
        <p className="text-sm text-gray-400">No posting history yet</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b border-gray-100">
          <tr>
            {['Subreddit', 'Title', 'Posted At', 'Status', 'Link'].map(h => (
              <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {posts.map(p => (
            <tr key={p.id} className="hover:bg-gray-50 transition-colors">
              <td className="px-4 py-3 font-medium text-orange-600">r/{p.subreddit}</td>
              <td className="px-4 py-3 text-gray-800 max-w-[240px] truncate" title={p.title}>{p.title}</td>
              <td className="px-4 py-3 text-gray-500 text-xs">{formatDateTime(p.posted_at)}</td>
              <td className="px-4 py-3">
                <StatusBadge status={p.status} />
              </td>
              <td className="px-4 py-3">
                {p.post_url ? (
                  <a
                    href={p.post_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-500 hover:text-blue-700 transition-colors text-xs"
                  >
                    View <ExternalLink className="w-3 h-3" />
                  </a>
                ) : p.error ? (
                  <span className="text-xs text-red-500 truncate max-w-[120px] block" title={p.error}>{p.error}</span>
                ) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    posted: 'bg-green-100 text-green-700',
    failed: 'bg-red-100 text-red-700',
    pending: 'bg-blue-100 text-blue-700',
    skipped: 'bg-gray-100 text-gray-600',
  }
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${map[status] ?? 'bg-gray-100 text-gray-600'}`}>
      {status}
    </span>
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
