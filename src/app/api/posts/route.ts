import { NextRequest, NextResponse } from 'next/server'
import { redis } from '@/lib/kv'
import { RedditPost, GlobalSettings } from '@/lib/types'
import { stripRPrefix, isValidTime } from '@/lib/utils'
import { z } from 'zod'
import { v4 as uuidv4 } from 'uuid'

export const dynamic = 'force-dynamic'

const PostSchema = z.object({
  subreddit: z.string().min(1).max(50),
  title: z.string().min(1).max(300),
  body: z.string().min(1).max(40000),
  earliest_time: z.string().refine(isValidTime, { message: 'Must be HH:MM' }),
  latest_time: z.string().refine(isValidTime, { message: 'Must be HH:MM' }),
  scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
}).refine(d => d.earliest_time < d.latest_time, {
  message: 'earliest_time must be before latest_time',
})

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'
    const limit = Math.min(Number(searchParams.get('limit') || '50'), 200)

    const settings = await redis.get<GlobalSettings>('settings:global')
    const paused = settings?.paused ?? false

    const pendingMembers = await redis.zrange('queue:pending', 0, -1)
    const historyIds = await redis.lrange('history:posts', 0, limit - 1)

    const fetchPosts = async (ids: string[]): Promise<RedditPost[]> => {
      if (ids.length === 0) return []
      const keys = ids.map(id => id.startsWith('post:') ? id : `post:${id}`)
      const pipeline = redis.pipeline()
      keys.forEach(k => pipeline.get(k))
      const results = await pipeline.exec()
      return (results as (RedditPost | null)[]).filter(Boolean) as RedditPost[]
    }

    const [pending, history] = await Promise.all([
      fetchPosts(pendingMembers as string[]),
      fetchPosts(historyIds as string[]),
    ])

    const filteredPending = status === 'all' || status === 'pending' ? pending : []
    const filteredHistory = status === 'all' || status === 'posted' || status === 'failed'
      ? history.filter(p => status === 'all' || p.status === status)
      : []

    return NextResponse.json({ pending: filteredPending, history: filteredHistory, paused })
  } catch (err) {
    console.error('GET /api/posts error:', err)
    return NextResponse.json({ error: 'Failed to fetch posts' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const rawPosts: unknown[] = Array.isArray(body.posts) ? body.posts : [body]

    const validated: z.infer<typeof PostSchema>[] = []
    const issues: { index: number; errors: string[] }[] = []

    rawPosts.forEach((raw, i) => {
      const result = PostSchema.safeParse(raw)
      if (result.success) {
        validated.push(result.data)
      } else {
        issues.push({ index: i, errors: result.error.errors.map(e => e.message) })
      }
    })

    if (issues.length > 0) {
      return NextResponse.json({ error: 'Validation failed', issues }, { status: 400 })
    }

    const now = new Date().toISOString()
    const pipeline = redis.pipeline()
    const ids: string[] = []

    for (const p of validated) {
      const id = uuidv4()
      ids.push(id)

      const post: RedditPost = {
        id,
        subreddit: stripRPrefix(p.subreddit),
        title: p.title,
        body: p.body,
        earliest_time: p.earliest_time,
        latest_time: p.latest_time,
        status: 'pending',
        created_at: now,
        scheduled_date: p.scheduled_date ?? null,
        posted_at: null,
        post_url: null,
        reddit_id: null,
        error: null,
        attempt_count: 0,
      }

      const score = computeScore(p.earliest_time, p.scheduled_date ?? null)
      pipeline.set(`post:${id}`, post)
      pipeline.zadd('queue:pending', { score, member: `post:${id}` })
    }

    await pipeline.exec()

    return NextResponse.json({ created: ids.length, ids }, { status: 201 })
  } catch (err) {
    console.error('POST /api/posts error:', err)
    return NextResponse.json({ error: 'Failed to create posts' }, { status: 500 })
  }
}

function computeScore(earliestTime: string, scheduledDate: string | null): number {
  const [h, m] = earliestTime.split(':').map(Number)
  const base = scheduledDate ? new Date(scheduledDate + 'T00:00:00Z') : new Date()
  base.setUTCHours(h, m, 0, 0)
  return base.getTime() / 1000
}
