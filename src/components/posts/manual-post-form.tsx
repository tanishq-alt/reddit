'use client'

import { useState } from 'react'
import { Send } from 'lucide-react'

interface Props {
  onSuccess: () => void
}

export default function ManualPostForm({ onSuccess }: Props) {
  const [form, setForm] = useState({
    subreddit: '',
    title: '',
    body: '',
    earliest_time: '09:00',
    latest_time: '12:00',
    scheduled_date: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess(false)
    setLoading(true)

    const payload = {
      posts: [{
        ...form,
        subreddit: form.subreddit.replace(/^r\//i, ''),
        scheduled_date: form.scheduled_date || null,
      }],
    }

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create post')
      setForm({ subreddit: '', title: '', body: '', earliest_time: '09:00', latest_time: '12:00', scheduled_date: '' })
      setSuccess(true)
      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Subreddit" required>
          <input
            value={form.subreddit}
            onChange={set('subreddit')}
            placeholder="e.g. humanresources"
            required
            className={inputCls}
          />
        </Field>
        <Field label="Scheduled Date (optional)">
          <input
            type="date"
            value={form.scheduled_date}
            onChange={set('scheduled_date')}
            className={inputCls}
          />
        </Field>
      </div>

      <Field label="Title" required>
        <input
          value={form.title}
          onChange={set('title')}
          placeholder="Post title"
          required
          maxLength={300}
          className={inputCls}
        />
      </Field>

      <Field label="Body" required>
        <textarea
          value={form.body}
          onChange={set('body')}
          placeholder="Post body text..."
          required
          rows={5}
          className={`${inputCls} resize-none`}
        />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Earliest Time (UTC)" required>
          <input
            type="time"
            value={form.earliest_time}
            onChange={set('earliest_time')}
            required
            className={inputCls}
          />
        </Field>
        <Field label="Latest Time (UTC)" required>
          <input
            type="time"
            value={form.latest_time}
            onChange={set('latest_time')}
            required
            className={inputCls}
          />
        </Field>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
      {success && <p className="text-sm text-green-600 bg-green-50 px-3 py-2 rounded-lg">Post added to queue.</p>}

      <button
        type="submit"
        disabled={loading}
        className="flex items-center gap-2 px-4 py-2 bg-reddit-orange text-white rounded-lg text-sm font-medium hover:bg-reddit-orange-hover transition-colors disabled:opacity-50"
      >
        <Send className="w-4 h-4" />
        {loading ? 'Adding…' : 'Add to Queue'}
      </button>
    </form>
  )
}

const inputCls = 'w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent bg-white'

function Field({ label, children, required }: { label: string; children: React.ReactNode; required?: boolean }) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  )
}
