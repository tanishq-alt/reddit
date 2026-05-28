import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, parseISO } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  try {
    return format(parseISO(iso), 'MMM d, yyyy HH:mm') + ' UTC'
  } catch {
    return iso
  }
}

export function stripRPrefix(subreddit: string): string {
  return subreddit.replace(/^r\//i, '').toLowerCase().trim()
}

export function isValidTime(t: string): boolean {
  return /^\d{2}:\d{2}$/.test(t)
}
