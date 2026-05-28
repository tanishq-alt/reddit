import { NextRequest, NextResponse } from 'next/server'
import { redis } from '@/lib/kv'
import { validateCronSecret } from '@/lib/validate-cron'
import { RedditPost, CronRun } from '@/lib/types'
import { z } from 'zod'

export const dynamic = 'force-dynamic'

const CompleteSchema = z.object({
  id: z.string().uuid(),
  success: z.boolean(),
  post_url: z.string().url().nullable(),
  reddit_id: z.string().nullable(),
  error: z.string().nullable(),
})

export async function POST(request: NextRequest) {
  if (!validateCronSecret(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json()
  const parsed = CompleteSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })
  }

  const { id, success, post_url, reddit_id, error } = parsed.data
  const postKey = `post:${id}`

  const post = await redis.get<RedditPost>(postKey)
  if (!post) {
    return NextResponse.json({ error: 'Post not found' }, { status: 404 })
  }

  const now = new Date().toISOString()
  const pipeline = redis.pipeline()

  if (success) {
    const updated: RedditPost = {
      ...post,
      status: 'posted',
      posted_at: now,
      post_url,
      reddit_id,
      error: null,
    }
    pipeline.set(postKey, updated)
    pipeline.zrem('queue:pending', postKey)
    pipeline.lpush('history:posts', postKey)
    pipeline.ltrim('history:posts', 0, 199)
    pipeline.set(`cooldown:r/${post.subreddit}`, '1', { ex: 10800 })
  } else {
    const newAttemptCount = post.attempt_count + 1
    const failed = newAttemptCount >= 3

    const updated: RedditPost = {
      ...post,
      status: failed ? 'failed' : 'pending',
      attempt_count: newAttemptCount,
      error: error ?? null,
    }
    pipeline.set(postKey, updated)

    if (failed) {
      pipeline.zrem('queue:pending', postKey)
      pipeline.lpush('history:posts', postKey)
      pipeline.ltrim('history:posts', 0, 199)
    }
  }

  const cronRun: CronRun = {
    run_at: now,
    posts_due: 1,
    posts_attempted: 1,
    posts_succeeded: success ? 1 : 0,
    posts_failed: success ? 0 : 1,
  }
  pipeline.lpush('cron:runs', JSON.stringify(cronRun))
  pipeline.ltrim('cron:runs', 0, 47)

  await pipeline.exec()

  return NextResponse.json({ ok: true })
}
