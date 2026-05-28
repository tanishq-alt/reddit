import { NextRequest } from 'next/server'

export function validateCronSecret(request: NextRequest): boolean {
  const auth = request.headers.get('authorization')
  if (!auth) return false
  const token = auth.replace(/^Bearer\s+/i, '')
  return token === process.env.CRON_SECRET
}
