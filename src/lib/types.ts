export type PostStatus = 'pending' | 'posted' | 'failed' | 'skipped'

export interface RedditPost {
  id: string
  subreddit: string
  title: string
  body: string
  earliest_time: string
  latest_time: string
  status: PostStatus
  created_at: string
  scheduled_date: string | null
  posted_at: string | null
  post_url: string | null
  reddit_id: string | null
  error: string | null
  attempt_count: number
}

export interface GlobalSettings {
  paused: boolean
  updated_at: string
}

export interface CronRun {
  run_at: string
  posts_due: number
  posts_attempted: number
  posts_succeeded: number
  posts_failed: number
}
