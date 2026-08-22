import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@/lib/utils'

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean
  variant?:
    | 'default'
    | 'destructive'
    | 'outline'
    | 'secondary'
    | 'ghost'
    | 'link'
    | 'cyber'
    | 'emerald'
    | 'amber'
  size?: 'default' | 'sm' | 'lg' | 'icon' | 'xs'
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'default',
      size = 'default',
      asChild = false,
      ...props
    },
    ref
  ) => {
    const Comp = asChild ? Slot : 'button'

    const variantStyles: Record<string, string> = {
      default:
        'bg-stone-100 text-stone-950 shadow-sm hover:bg-white active:bg-stone-200',
      destructive:
        'bg-rose-600 text-white shadow-sm hover:bg-rose-500 active:bg-rose-700',
      outline:
        'border border-white/15 bg-transparent text-stone-200 hover:bg-white/10 hover:text-white hover:border-white/25',
      secondary:
        'bg-white/10 text-stone-100 shadow-sm hover:bg-white/15 active:bg-white/5',
      ghost:
        'text-stone-400 hover:bg-white/10 hover:text-stone-100 active:bg-white/5',
      link: 'text-stone-300 underline-offset-4 hover:underline hover:text-white',
      cyber:
        'bg-stone-100 text-stone-950 font-semibold hover:bg-white active:opacity-90',
      emerald:
        'bg-stone-200 text-stone-950 shadow-sm hover:bg-white active:bg-stone-300',
      amber:
        'bg-amber-500 text-slate-950 font-semibold shadow-sm hover:bg-amber-400 active:bg-amber-600 shadow-amber-500/20',
    }

    const sizeStyles: Record<string, string> = {
      default: 'h-10 px-4 py-2 text-sm',
      xs: 'h-7 px-2.5 text-xs',
      sm: 'h-8 px-3 text-xs',
      lg: 'h-12 px-6 text-base',
      icon: 'h-9 w-9 p-0',
    }

    return (
      <Comp
        className={cn(
      'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-300 focus-visible:ring-offset-2 focus-visible:ring-offset-stone-950 disabled:pointer-events-none disabled:opacity-45 select-none cursor-pointer',
          variantStyles[variant] || variantStyles.default,
          sizeStyles[size] || sizeStyles.default,
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { Button }
