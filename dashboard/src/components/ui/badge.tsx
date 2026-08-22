import * as React from 'react'
import { cn } from '@/lib/utils'

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?:
    | 'default'
    | 'secondary'
    | 'destructive'
    | 'outline'
    | 'safe'
    | 'caution'
    | 'cyber'
    | 'glow'
}

function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const variantStyles: Record<string, string> = {
      default:
       'border-white/15 bg-white/[0.06] text-stone-300 border',
      secondary:
       'border-white/10 bg-white/[0.06] text-stone-400 border',
    destructive:
      'border-rose-500/30 bg-rose-950/40 text-rose-400 border shadow-sm shadow-rose-500/10',
      outline: 'text-stone-300 border border-white/15 bg-transparent',
    safe: 'border-white/15 bg-white/[0.06] text-stone-200 border',
    caution:
      'border-amber-500/40 bg-amber-950/50 text-amber-300 border shadow-sm shadow-amber-500/10',
      cyber:
       'border-white/20 bg-white/[0.06] text-stone-200 border',
      glow: 'border-white/20 bg-white/[0.06] text-stone-200 border',
  }

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
        variantStyles[variant] || variantStyles.default,
        className
      )}
      {...props}
    />
  )
}

export { Badge }
