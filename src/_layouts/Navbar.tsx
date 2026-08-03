'use client'

// React Imports
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { Compass, BookOpen, Flag, Trophy, Shield, Users, Gavel, User, ChevronDown, Loader2, Menu, X } from 'lucide-react';
import { useRouter, usePathname } from 'next/navigation'
import { useEffect, useState, useRef } from 'react'

// Shared Imports
import APP from '@/config'
import ImageWithFallback from '@/shared/components/ImageWithFallback'
import { useAuth } from '@/shared/contexts/AuthContext'
import { useTheme } from '@/shared/contexts/ThemeContext'

// Internal Imports
const NavbarLogsButton = dynamic(() => import('./components/NavbarLogsButton'), {
  ssr: false,
})

const NavbarNotifications = dynamic(() => import('@/widgets/notifications/NavbarNotifications'), {
  ssr: false,
})

const DevConfig = dynamic(() => import('@/widgets/dev-config'), {
  ssr: false,
})

const DEFAULT_NAVBAR_LOGO_SRC = '/logo.svg'

// ---------------------------------------------------------------------------
// DESIGN DIRECTION — carries the "field map" language from the homepage
// into the navbar: parchment surface, pine/gold/flag-red tri-stripe as a
// banner trim, trail-marker underlines instead of pill nav states, and
// ribbon-cut CTA buttons instead of rounded ones. Same component logic,
// none of the generic surface-token styling.
// ---------------------------------------------------------------------------
const INK = '#FFFFFF'
const PARCHMENT = '#F3EFE3'
const PINE = '#33513F'
const FLAG_RED = '#C1442D'
const TRAIL_GOLD = '#C98A2C'
const HAIRLINE = 'rgba(43,42,37,0.12)'

const NAV_LINK_BASE =
  'inline-flex items-center gap-1.5 px-0.5 pb-0.5 text-[15px] font-semibold border-b-2 transition-colors whitespace-nowrap'
const NAV_LINK_ACTIVE = `border-[${TRAIL_GOLD}] text-white`
const NAV_LINK_IDLE = `border-transparent text-slate-300 hover:text-white hover:border-[${PINE}]/35`

const CTA_BUTTON =
  'inline-flex items-center justify-center gap-2 font-bold text-sm transition-colors shadow-sm'
const CTA_RIBBON =
  'polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)'

const DROPDOWN_PANEL =
  `absolute left-0 mt-2 min-w-[13rem] bg-slate-950/95 border border-[rgba(243,239,227,0.12)] shadow-[0_6px_18px_rgba(15,23,42,0.35)] py-1 z-50`
const DROPDOWN_ITEM =
  `flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-slate-100 hover:bg-[rgba(51,81,63,0.18)] hover:text-white transition-colors`

function normalizeNavbarImageSrc(src?: string | null, fallback: string | null = null) {
  const value = String(src || '').trim()
  if (!value) return fallback
  if (/^(https?:\/\/|data:|blob:)/i.test(value) || value.startsWith('//')) return value
  if (value.startsWith('/')) return value

  const publicPath = value
    .replace(/^\.?\//, '')
    .replace(/^public\//, '')

  return publicPath ? `/${publicPath}` : fallback
}

export default function Navbar() {
  const router = useRouter()
  const { user, setUser, loading } = useAuth()
  const pathname = usePathname()

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [adminStatus, setAdminStatus] = useState(false)
  const [globalAdminStatus, setGlobalAdminStatus] = useState(false)

  const [scoreboardOpen, setScoreboardOpen] = useState(false)
  const scoreboardMenuRef = useRef<HTMLDivElement | null>(null)

  const [docsOpen, setDocsOpen] = useState(false)
  const docsMenuRef = useRef<HTMLDivElement | null>(null)

  const { theme, toggleTheme } = useTheme()
  const authReady = !loading
  const logoSrc = normalizeNavbarImageSrc(APP.image_logo, DEFAULT_NAVBAR_LOGO_SRC)
  const avatarSrc = normalizeNavbarImageSrc(user?.profile_picture_url || user?.picture || null, null)



  useEffect(() => {
    if (user) {
      let active = true

      import('@/features/admin/services/admin.service')
        .then(async ({ isAdmin, isGlobalAdmin }) => {
          const [admin, globalAdmin] = await Promise.all([
            isAdmin(),
            isGlobalAdmin(),
          ])

          if (!active) return
          setAdminStatus(admin)
          setGlobalAdminStatus(globalAdmin)
        })
        .catch(() => {
          if (!active) return
          setAdminStatus(false)
          setGlobalAdminStatus(false)
        })

      return () => {
        active = false
      }
    } else {
      setAdminStatus(false)
      setGlobalAdminStatus(false)
    }
  }, [user])

  const handleLogout = async () => {
    setMobileMenuOpen(false)
    const { AuthService } = await import('@/features/auth/services/auth.service')
    await AuthService.signOut()
    setUser(null)
    setAdminStatus(false)
    setGlobalAdminStatus(false)
    router.push('/login')
  }

  const showTeamScoreboard = APP.teams.enabled
  const showUserScoreboard = !showTeamScoreboard || !APP.teams.hideScoreboardIndividual
  const scoreboardOptionCount = Number(showUserScoreboard) + Number(showTeamScoreboard)
  const routeActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`)
  const scoreboardActive = routeActive('/scoreboard') || routeActive('/teams/scoreboard')
  const infoActive = routeActive('/info') || routeActive('/rules')
  const navLinkClass = (active = false) =>
    `${NAV_LINK_BASE} ${active ? NAV_LINK_ACTIVE : NAV_LINK_IDLE}`

  useEffect(() => {
    if (!scoreboardOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      if (!scoreboardMenuRef.current) return
      if (!scoreboardMenuRef.current.contains(event.target as Node)) {
        setScoreboardOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [scoreboardOpen])

  useEffect(() => {
    if (!docsOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      if (!docsMenuRef.current) return
      if (!docsMenuRef.current.contains(event.target as Node)) {
        setDocsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [docsOpen])

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileMenuOpen])

  return (
    <>
      <nav className="sticky top-0 z-50 border-b border-slate-800/70 bg-[rgba(15,23,42,0.96)] backdrop-blur-sm shadow-[0_15px_40px_rgba(15,23,42,0.3)]">
        {/* tri-stripe banner trim — same three colors as the hero flag */}
        <div className="flex h-[3px] w-full" aria-hidden="true">
          <div className="flex-1" style={{ background: PINE }} />
          <div className="flex-1" style={{ background: TRAIL_GOLD }} />
          <div className="flex-1" style={{ background: FLAG_RED }} />
        </div>

        <div className="border-b border-slate-800/50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex justify-between items-center h-16 gap-5">
              {/* Logo */}
              <div className="flex items-center space-x-8">
                <Link
                  href="/"
                  className="group flex items-center gap-2 caret-transparent rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#33513F]/40 focus-visible:ring-offset-0"
                  data-tour="navbar-logo"
                >
                  <ImageWithFallback
                    src={logoSrc}
                    alt={`${APP.shortName} logo`}
                    size={38}
                    className="rounded-full"
                  />
                  <span
                    className="text-[1.3rem] font-serif font-black uppercase tracking-tight transition-colors duration-150"
                    style={{ color: INK }}
                  >
                    <span className="group-hover:text-[#C1442D] transition-colors">{APP.shortName}</span>
                  </span>
                </Link>

                {/* Desktop menu */}
                <div className="hidden md:flex items-center space-x-6">
                  {authReady && user && (
                    <Link
                      href="/challenges"
                      className={navLinkClass(routeActive('/challenges'))}
                      data-tour="navbar-challenges"
                    >
                      <Flag size={16} /> Challenges
                    </Link>
                  )}

                  {authReady && user && scoreboardOptionCount > 0 && (
                    scoreboardOptionCount === 1 ? (
                      <Link
                        href={showTeamScoreboard ? '/teams/scoreboard' : '/scoreboard'}
                        className={navLinkClass(scoreboardActive)}
                        data-tour="navbar-scoreboard"
                      >
                        <Trophy size={16} /> Scoreboard
                      </Link>
                    ) : (
                      <div ref={scoreboardMenuRef} className="relative">
                        <button
                          type="button"
                          data-tour="navbar-scoreboard"
                          onClick={() => setScoreboardOpen((v) => !v)}
                          className={navLinkClass(scoreboardActive)}
                        >
                          <Trophy size={16} /> Scoreboard
                          <ChevronDown className={`h-3.5 w-3.5 opacity-70 transition-transform ${scoreboardOpen ? 'rotate-180' : ''}`} aria-hidden />
                        </button>
                        {scoreboardOpen && (
                          <div className={DROPDOWN_PANEL}>
                            {showUserScoreboard && (
                              <Link
                                href="/scoreboard"
                                onClick={() => setScoreboardOpen(false)}
                                className={DROPDOWN_ITEM}
                              >
                                <User size={16} />
                                User scoreboard
                              </Link>
                            )}
                            {showTeamScoreboard && (
                              <Link
                                href="/teams/scoreboard"
                                onClick={() => setScoreboardOpen(false)}
                                className={DROPDOWN_ITEM}
                              >
                                <Users size={16} />
                                Team scoreboard
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  )}

                  {authReady && user && APP.teams.enabled && (
                    <Link
                      href="/teams"
                      className={navLinkClass(routeActive('/teams') && !routeActive('/teams/scoreboard'))}
                    >
                      <Users size={16} /> Teams
                    </Link>
                  )}

                  {/* Info Dropdown */}
                  <div ref={docsMenuRef} className="relative">
                    <button
                      type="button"
                      data-tour="navbar-docs"
                      onClick={() => setDocsOpen((v) => !v)}
                      className={`${navLinkClass(infoActive)} !text-white`}
                    >
                      <Compass size={16} /> Info
                      <ChevronDown className={`h-3.5 w-3.5 opacity-70 transition-transform ${docsOpen ? 'rotate-180' : ''}`} aria-hidden />
                    </button>
                    {docsOpen && (
                      <div className={DROPDOWN_PANEL}>
                        <Link
                          href="/info"
                          onClick={() => setDocsOpen(false)}
                          className={DROPDOWN_ITEM}
                          data-tour="navbar-info"
                        >
                          <Compass size={16} />
                          Info
                        </Link>
                        <Link
                          href="/rules"
                          onClick={() => setDocsOpen(false)}
                          className={DROPDOWN_ITEM}
                          data-tour="navbar-rules"
                        >
                          <Gavel size={16} />
                          Rules
                        </Link>
                        <Link
                          href={APP.nxctf.nxctf_docs}
                          target="_blank"
                          onClick={() => setDocsOpen(false)}
                          className={DROPDOWN_ITEM}
                          data-tour="navbar-docs"
                        >
                          <BookOpen size={16} />
                          Docs
                        </Link>
                      </div>
                    )}
                  </div>

                  {authReady && adminStatus && user && (
                    <Link
                      href={globalAdminStatus ? '/admin/overview' : '/admin/challenges'}
                      className={navLinkClass(routeActive('/admin'))}
                    >
                      <Shield size={16} /> Admin
                    </Link>
                  )}
                </div>
              </div>

              {/* Right section */}
              <div className="flex items-center space-x-5">
                <div className="hidden sm:flex items-center space-x-3">
                  {!authReady ? (
                    <div
                      className="flex h-9 min-w-24 items-center justify-center border"
                      style={{ borderColor: HAIRLINE, color: `${INK}99` }}
                    >
                      <Loader2 className="h-4 w-4 animate-spin" aria-label="Loading navigation" />
                    </div>
                  ) : user ? (
                    <>
                      <Link
                        href="/profile"
                        className="group flex items-center gap-2 caret-transparent rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#33513F]/40 focus-visible:ring-offset-0"
                        data-tour="navbar-profile"
                      >
                        <ImageWithFallback src={avatarSrc} alt={user.username} size={34} className="rounded-full" />
                        <span
                          className="text-[15px] font-semibold transition-colors duration-150 group-hover:text-[#C1442D] truncate whitespace-nowrap max-w-[100px] md:max-w-[160px] block"
                          style={{ color: INK }}
                          title={user.username}
                        >
                          {user.username}
                        </span>
                      </Link>
                      <button
                        onClick={handleLogout}
                        className={`${CTA_BUTTON} hidden md:inline-flex pl-4 pr-5 py-2 text-[#F3EFE3]`}
                        style={{
                          background: FLAG_RED,
                          clipPath: CTA_RIBBON,
                        }}
                      >
                        Leave camp
                      </button>
                    </>
                  ) : (
                    <>
                      <Link
                        href="/login"
                        className={`${CTA_BUTTON} pl-4 pr-6 py-2 text-[#F3EFE3]`}
                        style={{
                          background: PINE,
                          clipPath: CTA_RIBBON,
                        }}
                      >
                        Login
                      </Link>
                      <Link
                        href="/register"
                        className={`${CTA_BUTTON} px-4 py-2 bg-[rgba(243,239,227,0.14)]`}
                        style={{ borderColor: 'rgba(243,239,227,0.25)', color: 'white', borderWidth: '2px', clipPath: CTA_RIBBON }}
                      >
                        Register
                      </Link>
                    </>
                  )}
                </div>

                {/* Notifications */}
                {authReady && user && (
                  <NavbarNotifications theme={theme} globalAdminStatus={globalAdminStatus} />
                )}

                {/* Logs Icon */}
                {authReady && user && (
                  <NavbarLogsButton theme={theme} pathname={pathname} />
                )}

                {/* Dev Config Widget */}
                <DevConfig />

                {/* Mobile toggle */}
                <button
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="md:hidden p-2 transition-all duration-150"
                  style={{ color: `${INK}99` }}
                >
                  {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
                </button>
              </div>
            </div>

          </div>
        </div>
      </nav>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] overflow-y-auto transition-all duration-200 md:hidden" style={{ background: 'rgba(15,23,42,0.98)' }}>
          <div className="flex h-[3px] w-full" aria-hidden="true">
            <div className="flex-1" style={{ background: PINE }} />
            <div className="flex-1" style={{ background: TRAIL_GOLD }} />
            <div className="flex-1" style={{ background: FLAG_RED }} />
          </div>
          <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: HAIRLINE }}>
            <span className="text-lg font-serif font-black uppercase tracking-tight" style={{ color: INK }}>Menu</span>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 transition-all duration-150"
              style={{ color: `${INK}99` }}
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="px-4 pt-4 pb-6 space-y-1 animate-fade-in">
            {/* Profile */}
            {authReady && user && (
              <Link
                href="/profile"
                className="flex items-center space-x-3 px-1 py-3 border-b border-dashed mb-2"
                style={{ borderColor: `${INK}22` }}
                onClick={() => setMobileMenuOpen(false)}
              >
                <ImageWithFallback src={avatarSrc} alt={user.username} size={36} className="rounded-full" />
                <span
                  className="text-[15px] font-semibold truncate whitespace-nowrap max-w-[120px] block"
                  style={{ color: INK }}
                  title={user.username}
                >
                  {user.username}
                </span>
              </Link>
            )}

            {authReady && user && (
              <>
                <Link
                  href="/challenges"
                  className="px-1 py-3 flex items-center gap-2 text-[15px] font-medium border-b border-dashed transition-all duration-150"
                  style={{ color: INK, borderColor: `${INK}18` }}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Flag size={18} /> Challenges
                </Link>
                {scoreboardOptionCount > 0 && (
                  scoreboardOptionCount === 1 ? (
                    <Link
                      href={showTeamScoreboard ? '/teams/scoreboard' : '/scoreboard'}
                      className="px-1 py-3 flex items-center gap-2 text-[15px] font-medium border-b border-dashed transition-all duration-150"
                      style={{ color: INK, borderColor: `${INK}18` }}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <Trophy size={18} /> Scoreboard
                    </Link>
                  ) : (
                    <details className="border-b border-dashed" style={{ borderColor: `${INK}18` }}>
                      <summary
                        className="px-1 py-3 flex items-center gap-2 text-[15px] font-medium cursor-pointer"
                        style={{ color: INK }}
                      >
                        <Trophy size={18} /> Scoreboard
                      </summary>
                      <div className="mb-2 ml-6 flex flex-col gap-1">
                        {showUserScoreboard && (
                          <Link
                            href="/scoreboard"
                            className="px-1 py-2 text-sm flex items-center gap-2"
                            style={{ color: `${INK}CC` }}
                            onClick={() => setMobileMenuOpen(false)}
                          >
                            <User size={16} />
                            User scoreboard
                          </Link>
                        )}
                        {showTeamScoreboard && (
                          <Link
                            href="/teams/scoreboard"
                            className="px-1 py-2 text-sm flex items-center gap-2"
                            style={{ color: `${INK}CC` }}
                            onClick={() => setMobileMenuOpen(false)}
                          >
                            <Users size={16} />
                            Team scoreboard
                          </Link>
                        )}
                      </div>
                    </details>
                  )
                )}
                {APP.teams.enabled && (
                  <Link
                    href="/teams"
                    className="px-1 py-3 flex items-center gap-2 text-[15px] font-medium border-b border-dashed transition-all duration-150"
                    style={{ color: INK, borderColor: `${INK}18` }}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Users size={18} /> Teams
                  </Link>
                )}
              </>
            )}

            {/* Info Menu - Mobile */}
            <details className="border-b border-dashed" style={{ borderColor: `${INK}18` }}>
              <summary className="px-1 py-3 flex items-center gap-2 text-[15px] font-medium cursor-pointer" style={{ color: INK }}>
                <BookOpen size={18} /> Info
              </summary>
              <div className="mb-2 ml-6 flex flex-col gap-1">
                <Link
                  href="/info"
                  className="px-1 py-2 text-sm flex items-center gap-2 text-slate-100"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Compass size={16} /> Info
                </Link>
                <Link
                  href="/rules"
                  className="px-1 py-2 text-sm flex items-center gap-2 text-slate-100"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Gavel size={16} /> Rules
                </Link>
                <Link
                  href="/docs"
                  className="px-1 py-2 text-sm flex items-center gap-2 text-slate-100"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <BookOpen size={16} /> Docs
                </Link>
              </div>
            </details>

            {authReady && user && (
              <div className="pt-3 space-y-2">
                {adminStatus && (
                  <Link
                    href={globalAdminStatus ? '/admin/overview' : '/admin/challenges'}
                    className="px-1 py-2 flex items-center gap-2 text-[15px] font-medium transition-all duration-150"
                    style={{ color: INK }}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Shield size={18} /> Admin
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className={`${CTA_BUTTON} w-full justify-center pl-4 pr-6 py-2.5 text-[#F3EFE3]`}
                  style={{
                    background: FLAG_RED,
                    clipPath: CTA_RIBBON,
                  }}
                >
                  Leave camp
                </button>
              </div>
            )}

            {authReady && !user && (
              <div className="pt-3 space-y-2">
                <Link
                  href="/login"
                  className={`${CTA_BUTTON} flex items-center justify-center pl-4 pr-6 py-2.5 text-[#F3EFE3]`}
                  style={{
                    background: PINE,
                    clipPath: CTA_RIBBON,
                  }}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className={`${CTA_BUTTON} flex items-center justify-center px-4 py-2.5 bg-[rgba(243,239,227,0.14)]`}
                  style={{ borderColor: 'rgba(243,239,227,0.25)', color: 'white', borderWidth: '2px', clipPath: CTA_RIBBON }}
                  onClick={() => setMobileMenuOpen(false)}
                >
                    
                </Link>
              </div>
            )}
          </div>
        </div>
      )}


    </>
  )
}