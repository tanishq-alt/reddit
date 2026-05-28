'use client'

import { useState, useRef } from 'react'
import Papa from 'papaparse'
import { Upload, FileText, CheckCircle, AlertCircle } from 'lucide-react'

interface CsvRow {
  subreddit: string
  title: string
  body: string
  earliest_time: string
  latest_time: string
  scheduled_date?: string
}

interface Props {
  onSuccess: () => void
}

export default function CsvUploader({ onSuccess }: Props) {
  const [rows, setRows] = useState<CsvRow[]>([])
  const [parseError, setParseError] = useState('')
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [resultMsg, setResultMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFile = (file: File) => {
    setParseError('')
    setRows([])
    setSubmitStatus('idle')

    Papa.parse<CsvRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        const required = ['subreddit', 'title', 'body', 'earliest_time', 'latest_time']
        const headers = result.meta.fields ?? []
        const missing = required.filter(f => !headers.includes(f))
        if (missing.length > 0) {
          setParseError(`Missing columns: ${missing.join(', ')}`)
          return
        }
        setRows(result.data)
      },
      error: (err) => setParseError(err.message),
    })
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  const submit = async () => {
    if (rows.length === 0) return
    setSubmitStatus('loading')

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          posts: rows.map(r => ({
            ...r,
            subreddit: r.subreddit.replace(/^r\//i, ''),
            scheduled_date: r.scheduled_date || null,
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Upload failed')
      setResultMsg(`${data.created} post${data.created !== 1 ? 's' : ''} added to queue.`)
      setSubmitStatus('done')
      setRows([])
      onSuccess()
    } catch (err) {
      setResultMsg(err instanceof Error ? err.message : 'Upload failed')
      setSubmitStatus('error')
    }
  }

  return (
    <div className="space-y-4">
      <div
        onDrop={handleDrop}
        onDragOver={e => e.preventDefault()}
        onClick={() => fileRef.current?.click()}
        className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center cursor-pointer hover:border-orange-300 hover:bg-orange-50 transition-colors"
      >
        <Upload className="w-8 h-8 text-gray-300 mx-auto mb-2" />
        <p className="text-sm font-medium text-gray-600">Drop CSV file or click to upload</p>
        <p className="text-xs text-gray-400 mt-1">
          Columns: subreddit, title, body, earliest_time, latest_time (+ optional: scheduled_date)
        </p>
        <input
          ref={fileRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={e => { if (e.target.files?.[0]) handleFile(e.target.files[0]) }}
        />
      </div>

      {parseError && (
        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {parseError}
        </div>
      )}

      {rows.length > 0 && (
        <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <FileText className="w-4 h-4 text-gray-400" />
              {rows.length} row{rows.length !== 1 ? 's' : ''} parsed
            </span>
            <button
              onClick={submit}
              disabled={submitStatus === 'loading'}
              className="flex items-center gap-2 px-3 py-1.5 bg-reddit-orange text-white rounded-lg text-sm font-medium hover:bg-reddit-orange-hover transition-colors disabled:opacity-50"
            >
              {submitStatus === 'loading' ? 'Uploading…' : 'Upload Queue'}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="text-xs w-full">
              <thead>
                <tr className="text-gray-400 border-b border-gray-200">
                  <th className="pb-1 text-left">r/subreddit</th>
                  <th className="pb-1 text-left">title</th>
                  <th className="pb-1 text-left">window</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((r, i) => (
                  <tr key={i} className="text-gray-600 border-b border-gray-100 last:border-0">
                    <td className="py-1 pr-3">r/{r.subreddit.replace(/^r\//i, '')}</td>
                    <td className="py-1 pr-3 max-w-[200px] truncate">{r.title}</td>
                    <td className="py-1">{r.earliest_time}–{r.latest_time}</td>
                  </tr>
                ))}
                {rows.length > 5 && <tr><td colSpan={3} className="py-1 text-gray-400">…and {rows.length - 5} more</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(submitStatus === 'done' || submitStatus === 'error') && (
        <div className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${
          submitStatus === 'done'
            ? 'text-green-700 bg-green-50'
            : 'text-red-600 bg-red-50'
        }`}>
          {submitStatus === 'done'
            ? <CheckCircle className="w-4 h-4 shrink-0" />
            : <AlertCircle className="w-4 h-4 shrink-0" />
          }
          {resultMsg}
        </div>
      )}

      <div className="text-xs text-gray-400 bg-gray-50 rounded-lg p-3 border border-gray-100 font-mono">
        <span className="block font-sans font-medium text-gray-500 mb-1">CSV format example:</span>
        subreddit,title,body,earliest_time,latest_time<br />
        humanresources,&quot;We switched HR tools&quot;,&quot;Body text...&quot;,09:00,12:00
      </div>
    </div>
  )
}
