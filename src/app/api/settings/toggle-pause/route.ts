import { NextResponse } from 'next/server'
import { redis } from '@/lib/kv'
import { GlobalSettings } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function POST() {
  const existing = await redis.get<GlobalSettings>('settings:global')
  const updated: GlobalSettings = {
    paused: !existing?.paused,
    updated_at: new Date().toISOString(),
  }
  await redis.set('settings:global', updated)
  return NextResponse.json(updated)
}
