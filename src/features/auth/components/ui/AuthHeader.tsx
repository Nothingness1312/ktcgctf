import React from 'react'
import { THEME_PRIMARY_PILL_CLASS } from '@/shared/styles'

interface AuthHeaderProps {
  badge?: string
  title: string
  subtitle?: string
}

export function AuthHeader({ badge, title, subtitle }: AuthHeaderProps) {
  return (
    <div className="mb-8 text-center">
      {badge ? (
        <div className="mb-4 inline-flex items-center rounded-full border border-slate-700/70 bg-slate-900/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-300">
          {badge}
        </div>
      ) : null}
      <h1 className="text-2xl font-serif font-black uppercase tracking-tight text-slate-50 sm:text-3xl">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-2 text-sm leading-6 text-slate-400">
          {subtitle}
        </p>
      )}
    </div>
  )
}
