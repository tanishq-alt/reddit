import { Redis } from '@upstash/redis'

// KV_REST_API_URL / KV_REST_API_TOKEN are the env var names used throughout.
// Upstash provisions UPSTASH_REDIS_REST_URL/TOKEN by default — rename them in
// the Vercel dashboard to KV_REST_API_* so everything uses one consistent name.
export const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})
