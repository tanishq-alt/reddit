import { NextRequest, NextResponse } from 'next/server'
import { redis } from '@/lib/kv'
import { validateCronSecret } from '@/lib/validate-cron'
import { RedditPost, GlobalSettings } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  if (!validateCronSecret(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const now = new Date()
  const runAt = now.toISOString()

  const settings = await redis.get<GlobalSettings>('settings:global')
  if (settings?.paused) {
    return NextResponse.json({ paused: true, posts: [], run_at: runAt })
  }

  const todayUTC = now.toISOString().slice(0, 10)
  const currentHHMM = now.toISOString().slice(11, 16)

  const memberIds = await redis.zrange('queue:pending', 0, -1) as string[]
  if (memberIds.length === 0) {
    return NextResponse.json({ paused: false, posts: [], run_at: runAt })
  }

  const pipeline = redis.pipeline()
  memberIds.forEach(id => {
    const key = id.startsWith('post:') ? id : `post:${id}`
    pipeline.get(key)
  })
  const results = await pipeline.exec() as (RedditPost | null)[]

  const due: RedditPost[] = []

  for (const post of results) {
    if (!post || post.status !== 'pending') continue
    if (due.length >= 10) break

    // Check scheduled date
    if (post.scheduled_date && post.scheduled_date !== todayUTC) continue

    // Check time window — post must be within earliest..latest this hour
    if (currentHHMM < post.earliest_time || currentHHMM >= post.latest_time) continue

    // Check 3-hour subreddit cooldown
    const cooldownKey = `cooldown:r/${post.subreddit}`
    const onCooldown = await redis.exists(cooldownKey)
    if (onCooldown) continue

    due.push(post)
  }

  // Truncate body to 10KB to stay within GitHub Actions output limits
  const safePosts = due.map(p => ({
    ...p,
    body: p.body.slice(0, 10240),
  }))

  return NextResponse.json({ paused: false, posts: safePosts, run_at: runAt })
}
