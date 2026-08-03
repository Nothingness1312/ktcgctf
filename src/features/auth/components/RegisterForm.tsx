'use client'

import React, { useMemo, useState } from 'react'
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react'
import { useRegister } from '../hooks'
import { isValidUsername } from '../lib/auth-utils'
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
  PasswordMatchIndicator,
} from './ui'

// ---------------------------------------------------------------------------
// NOTE — this file is a thin composition wrapper. The card surface, input
// borders, and button shape all live inside ./ui (AuthCard, AuthInput,
// AuthButton, ...), which weren't shared, so they still carry whatever
// styling they had before. The only visual surface this file actually
// renders is the two eye-toggle buttons below — recolored to the night
// field-map palette (flag red on hover instead of blue) so at least that
// piece matches. For the card/input/button shapes to change too, share the
// ./ui component files.
// ---------------------------------------------------------------------------
const FLAG_RED = '#E2604A'

export default function RegisterForm() {
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const {
    formData,
    handleChange,
    handleRegister,
    loading,
    error,
    success,
    setCaptchaToken,
    turnstileKey,
    captchaEnabled,
    captchaSiteKey
  } = useRegister()

  const usernameError = useMemo(() => {
    if (!formData.username) return ''
    return isValidUsername(formData.username) ?? ''
  }, [formData.username])

  return (
    <AuthCard className="mx-auto w-full max-w-5xl border-slate-800/80 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
        <div className="flex w-full flex-col gap-5 rounded-[1.35rem] border border-slate-800/70 bg-[linear-gradient(145deg,rgba(15,23,42,0.96),rgba(8,15,26,0.9))] p-5 shadow-inner shadow-slate-950/30 sm:p-6 lg:max-w-[320px]">
          <AuthHeader
            badge="New recruit"
            title="Join the camp"
            subtitle="Start capturing flags today"
          />

          <div className="rounded-2xl border border-[#C98A2C]/20 bg-slate-950/70 p-5 text-sm leading-7 text-slate-400 text-center w-full shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
            <div className="w-full">
              <p className="font-semibold uppercase tracking-[0.2em] text-[#F2C97D] whitespace-normal">Before you enter</p>
              <p className="mt-3 break-words text-slate-400">
                Create your account, verify your credentials, and step into the field with your first flag.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col h-full min-w-0">
          <form className="space-y-3" onSubmit={handleRegister}>
            <div className="space-y-2.5 rounded-[1.25rem] border border-slate-800/50 bg-slate-950/35 p-3 sm:p-4">
              <AuthInput
                id="username"
                name="username"
                type="text"
                required
                placeholder="Username"
                icon={User}
                error={usernameError}
                value={formData.username}
                onChange={handleChange}
              />

              <AuthInput
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="Email address"
                icon={Mail}
                value={formData.email}
                onChange={handleChange}
              />

              <AuthInput
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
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

              <AuthInput
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                placeholder="Confirm Password"
                icon={Lock}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((value) => !value)}
                    className="rounded-lg p-1 text-slate-500 transition-colors hover:text-[#C98A2C] focus:outline-none"
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
                value={formData.confirmPassword}
                onChange={handleChange}
              />

              {(formData.password || formData.confirmPassword) && (
                <div className="rounded-xl border border-slate-800/60 bg-slate-900/60 px-3 py-2">
                  <PasswordMatchIndicator
                    password={formData.password}
                    confirmPassword={formData.confirmPassword}
                  />
                </div>
              )}
            </div>

            {error && (
              <AuthStatusMessage tone="error">{error}</AuthStatusMessage>
            )}

            {success && (
              <AuthStatusMessage tone="success" title="Check your email">
                {success}
              </AuthStatusMessage>
            )}

            {captchaEnabled && (
              <div className="w-full">
                <AuthTurnstile
                  turnstileKey={turnstileKey}
                  siteKey={captchaSiteKey}
                  onSuccess={(token) => setCaptchaToken(token)}
                  onExpire={() => setCaptchaToken(null)}
                />
              </div>
            )}

            <AuthButton type="submit" loading={loading}>
              Register
            </AuthButton>

            <AuthDivider />
            <GoogleLoginButton />
          </form>

          <AuthFooter text="Already at the gate?" href="/login" linkText="Sign in" />
        </div>
      </div>
    </AuthCard>
  )
}