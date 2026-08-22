import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatAddress(address: string, digits = 4): string {
  if (!address) return ''
  if (address.length <= digits * 2 + 2) return address
  return `${address.slice(0, digits + 2)}…${address.slice(-digits)}`
}

export function formatHash(hash: string, leading = 10, trailing = 8): string {
  if (!hash) return ''
  if (hash.length <= leading + trailing) return hash
  return `${hash.slice(0, leading)}…${hash.slice(-trailing)}`
}

export function formatTimestamp(tsInSeconds: number): string {
  if (!tsInSeconds || isNaN(tsInSeconds)) return '—'
  const d = new Date(tsInSeconds * 1000)
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}
