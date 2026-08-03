import React from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import {
  THEME_PRIMARY_BG_CLASS,
  THEME_PRIMARY_BG_HOVER_CLASS,
  THEME_PRIMARY_SHADOW_CLASS,
} from '@/shared/styles'

interface AuthButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode
  loading?: boolean
}

export function AuthButton({ children, loading, className = '', disabled, ...props }: AuthButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cn(
        'relative flex w-full items-center justify-center overflow-hidden rounded-2xl border border-[#C1442D]/30 bg-[#C1442D] px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_30px_rgba(193,68,45,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#b63b26] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70',
        className
      )}
    >
      <span className="relative z-10 flex items-center gap-2">
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Processing...
          </>
        ) : (
          children
        )}
      </span>
    </button>
  )
}
