'use client'

import { useState, useEffect, useCallback } from 'react'
import { RedditPost } from '@/lib/types'
import PauseToggle from '@/components/settings/pause-toggle'
import QueueTable from '@/components/posts/queue-table'
import HistoryTable from '@/components/posts/history-table'
import ManualPostForm from '@/components/posts/manual-post-form'
import CsvUploader from '@/components/posts/csv-uploader'
import { Clock, CheckCircle, XCircle, Upload, PenLine } from 'lucide-react'

type Tab = 'manual' | 'csv'

export default function DashboardPage() {
  const [pending, setPending] = useState<RedditPost[]>([])
  const [history, setHistory] = useState<RedditPost[]>([])
  const [paused, setPaused] = useState(false)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>('manual')

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/posts')
      if (!res.ok) return
      const data = await res.json()
      setPending(data.pending ?? [])
      setHistory(data.history ?? [])
      setPaused(data.paused ?? false)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 30000)
    return () => clearInterval(interval)
  }, [fetchData])

  const stats = {
    pending: pending.length,
    posted: history.filter(p => p.status === 'posted').length,
    failed: history.filter(p => p.status === 'failed').length,
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reddit Posting Agent</h1>
          <p className="text-sm text-gray-500 mt-1">Automated scheduler &amp; queue manager</p>
        </div>
        <PauseToggle paused={paused} onToggle={async () => {
          const res = await fetch('/api/settings/toggle-pause', { method: 'POST' })
          if (res.ok) {
            const data = await res.json()
            setPaused(data.paused)
          }
        }} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <StatCard icon={<Clock className="w-5 h-5 text-blue-500" />} label="Pending" value={stats.pending} color="blue" loading={loading} />
        <StatCard icon={<CheckCircle className="w-5 h-5 text-green-500" />} label="Posted" value={stats.posted} color="green" loading={loading} />
        <StatCard icon={<XCircle className="w-5 h-5 text-red-500" />} label="Failed" value={stats.failed} color="red" loading={loading} />
      </div>

      {/* Add Posts */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        <div className="flex border-b border-gray-200">
          <TabButton active={activeTab === 'manual'} onClick={() => setActiveTab('manual')} icon={<PenLine className="w-4 h-4" />} label="Manual Entry" />
          <TabButton active={activeTab === 'csv'} onClick={() => setActiveTab('csv')} icon={<Upload className="w-4 h-4" />} label="CSV Upload" />
        </div>
        <div className="p-6">
          {activeTab === 'manual'
            ? <ManualPostForm onSuccess={fetchData} />
            : <CsvUploader onSuccess={fetchData} />
          }
        </div>
      </div>

      {/* Queue */}
      <section>
        <h2 className="text-lg font-semibold text-gray-800 mb-3">Pending Queue</h2>
        <QueueTable posts={pending} loading={loading} />
      </section>

      {/* History */}
      <section>
        <h2 className="text-lg font-semibold text-gray-800 mb-3">Posting History</h2>
        <HistoryTable posts={history} loading={loading} />
      </section>
    </div>
  )
}

function StatCard({ icon, label, value, color, loading }: {
  icon: React.ReactNode
  label: string
  value: number
  color: 'blue' | 'green' | 'red'
  loading: boolean
}) {
  const bg = { blue: 'bg-blue-50', green: 'bg-green-50', red: 'bg-red-50' }[color]
  return (
    <div className={`${bg} rounded-xl p-4 border border-gray-100`}>
      <div className="flex items-center gap-2 mb-2">{icon}<span className="text-sm font-medium text-gray-600">{label}</span></div>
      <div className="text-3xl font-bold text-gray-900">
        {loading ? <span className="text-gray-300">—</span> : value}
      </div>
    </div>
  )
}

function TabButton({ active, onClick, icon, label }: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
        active
          ? 'border-orange-500 text-orange-600'
          : 'border-transparent text-gray-500 hover:text-gray-700'
      }`}
    >
      {icon}{label}
    </button>
  )
}
