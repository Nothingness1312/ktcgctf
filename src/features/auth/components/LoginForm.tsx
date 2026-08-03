'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { useLogin } from '../hooks'
import { THEME_PRIMARY_RING_CLASS, THEME_PRIMARY_TEXT_CLASS } from '@/shared/styles'
import GoogleLoginButton from './GoogleLoginButton'
import {
  AuthButton,
  AuthCard,
  AuthDivider,
  AuthFooter,
  AuthHeader,
  AuthInput,
  AuthStatusMessage,
  AuthTurnstile,
} from './ui'

export default function LoginForm() {
  const [showPassword, setShowPassword] = useState(false)
  const {
    formData,
    handleChange,
    handleLogin,
    loading,
    error,
    setCaptchaToken,
    turnstileKey,
    captchaEnabled,
    captchaSiteKey
  } = useLogin()

  return (
    <AuthCard className="mx-auto w-full max-w-5xl border-slate-800/80 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
        <div className="flex w-full flex-col gap-5 rounded-[1.35rem] border border-slate-800/70 bg-[linear-gradient(145deg,rgba(15,23,42,0.96),rgba(8,15,26,0.9))] p-5 shadow-inner shadow-slate-950/30 sm:p-6 lg:max-w-[320px]">
          <AuthHeader
            badge="Welcome Back"
            title="Sign in to KTCG CTF"
            subtitle="Continue your CTF journey"
          />

          <div className="rounded-2xl border border-[#C98A2C]/20 bg-slate-950/70 p-5 text-sm leading-7 text-slate-400 text-center w-full shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
            <p className="font-semibold uppercase tracking-[0.2em] text-[#F2C97D] whitespace-normal">Return to the field</p>
            <p className="mt-3 break-words text-slate-400">
              Sign in, pick up where you left off, and keep pushing through the challenge board.
            </p>
          </div>
        </div>

        <div className="flex flex-col h-full min-w-0">
          <form className="space-y-3" onSubmit={handleLogin}>
            <div className="space-y-2.5 rounded-[1.25rem] border border-slate-800/50 bg-slate-950/35 p-3 sm:p-4">
              <AuthInput
                id="identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                required
                placeholder="Email or username"
                icon={Mail}
                value={formData.identifier}
                onChange={handleChange}
              />
              <AuthInput
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                placeholder="Password"
                icon={Lock}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="rounded-lg p-1 text-slate-500 transition-colors hover:text-[#C98A2C] focus:outline-none"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
                value={formData.password}
                onChange={handleChange}
              />
            </div>

            {error && (
              <AuthStatusMessage tone="error">{error}</AuthStatusMessage>
            )}

            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-slate-400 transition-colors hover:text-[#C98A2C]"
              >
                Forgot password?
              </Link>
            </div>

            {captchaEnabled && (
              <AuthTurnstile
                turnstileKey={turnstileKey}
                siteKey={captchaSiteKey}
                onSuccess={(token) => setCaptchaToken(token)}
                onExpire={() => setCaptchaToken(null)}
              />
            )}

            <AuthButton type="submit" loading={loading}>
              Sign In
            </AuthButton>

            <AuthDivider />
            <GoogleLoginButton />
          </form>

          <AuthFooter text="New to KTCG CTF?" href="/register" linkText="Create an account" />
        </div>
      </div>
    </AuthCard>
  )
}
