'use client'

import { useState } from 'react'
import { Pause, Play } from 'lucide-react'

interface Props {
  paused: boolean
  onToggle: () => Promise<void>
}

export default function PauseToggle({ paused, onToggle }: Props) {
  const [loading, setLoading] = useState(false)

  const handle = async () => {
    setLoading(true)
    try { await onToggle() } finally { setLoading(false) }
  }

  return (
    <button
      onClick={handle}
      disabled={loading}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all shadow-sm border ${
        paused
          ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100'
          : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
      } disabled:opacity-50`}
    >
      {paused
        ? <><Play className="w-4 h-4" /> Resume Agent</>
        : <><Pause className="w-4 h-4" /> Pause Agent</>
      }
    </button>
  )
}
