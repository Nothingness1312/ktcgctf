'use client'

import React from 'react'
import Link from 'next/link'
import { Mail } from 'lucide-react'
import { useForgotPassword } from '../hooks'
import { THEME_PRIMARY_TEXT_CLASS } from '@/shared/styles'
import {
  AuthButton,
  AuthCard,
  AuthHeader,
  AuthInput,
  AuthStatusMessage,
  AuthTurnstile,
} from './ui'

export default function ForgotPasswordForm() {
  const {
    email,
    setEmail,
    handleSubmit,
    loading,
    error,
    success,
    setCaptchaToken,
    turnstileKey,
    captchaEnabled,
    captchaSiteKey
  } = useForgotPassword()

  return (
    <AuthCard className="mx-auto w-full max-w-5xl border-slate-800/80 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
        <div className="flex w-full flex-col gap-5 rounded-[1.35rem] border border-slate-800/70 bg-[linear-gradient(145deg,rgba(15,23,42,0.96),rgba(8,15,26,0.9))] p-5 shadow-inner shadow-slate-950/30 sm:p-6 lg:max-w-[320px]">
          <AuthHeader
            badge="Password Recovery"
            title="Reset your password"
            subtitle="We&apos;ll send you a reset link"
          />

          <div className="rounded-2xl border border-[#C98A2C]/20 bg-slate-950/70 p-5 text-sm leading-7 text-slate-400 text-center w-full shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
            <p className="font-semibold uppercase tracking-[0.2em] text-[#F2C97D] whitespace-normal">Recover access</p>
            <p className="mt-3 break-words text-slate-400">
              Enter your email and we&apos;ll send the reset instructions straight to your inbox.
            </p>
          </div>
        </div>

        <div className="flex flex-col h-full min-w-0">
          <form className="space-y-3" onSubmit={handleSubmit}>
            <div className="rounded-[1.25rem] border border-slate-800/50 bg-slate-950/35 p-3 sm:p-4">
              <AuthInput
                type="email"
                name="email"
                required
                placeholder="Email address"
                icon={Mail}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {captchaEnabled && (
              <AuthTurnstile
                turnstileKey={turnstileKey}
                siteKey={captchaSiteKey}
                onSuccess={(token) => setCaptchaToken(token)}
                onExpire={() => setCaptchaToken(null)}
              />
            )}

            {error && (
              <AuthStatusMessage tone="error">{error}</AuthStatusMessage>
            )}

            {success && (
              <AuthStatusMessage tone="success" title="Check your email for reset instructions">
                {success}
              </AuthStatusMessage>
            )}

            <AuthButton type="submit" loading={loading}>
              Send Reset Email
            </AuthButton>
          </form>

          <div className="mt-4 text-center">
            <Link
              href="/login"
              className="text-sm font-semibold text-slate-400 transition-colors hover:text-[#C98A2C]"
            >
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    </AuthCard>
  )
}
