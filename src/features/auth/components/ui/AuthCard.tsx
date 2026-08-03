'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/shared/lib/utils'
import { SURFACE_GLASS_CARD_CLASS, SURFACE_INTERACTIVE_HOVER_CLASS } from '@/shared/styles'

interface AuthCardProps {
  children: React.ReactNode
  className?: string
}

export function AuthCard({ children, className }: AuthCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className={cn(
        'w-full rounded-[1.75rem] border border-slate-800/80 bg-[rgba(10,16,24,0.9)] px-6 py-8 shadow-[0_20px_70px_rgba(2,6,23,0.35)] backdrop-blur-xl sm:px-8 sm:py-10',
        className
      )}
    >
      {children}
    </motion.div>
  )
}
