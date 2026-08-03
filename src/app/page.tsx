"use client"

// React Imports
import { useEffect, useState } from "react"
import { motion, useReducedMotion } from "framer-motion"
import {
  Trophy, Users, Zap, Shield, ArrowRight,
  ListChecks, Server, CalendarDays, Terminal
} from 'lucide-react'
import Link from "next/link"

// Shared Imports
import APP from '@/config'
import Loader from '@/shared/components/Loader'
import BrandLogo from '@/shared/components/BrandLogo'
import PageBackground from '@/shared/components/PageBackground'
import Footer from "@/_layouts/Footer"
import { useAuth } from '@/shared/contexts/AuthContext'
import { THEME_PRIMARY_SELECTION_CLASS } from '@/shared/styles'

// ---------------------------------------------------------------------------
// DESIGN DIRECTION — "the field map"
// Second pass drops the radio/signal concept entirely and takes the name at
// its word: this is Capture The Flag. So the page is a topographic field
// map — a flag physically hoisted at the hero, and the feature list is a
// zigzag trail of waypoints you walk, not a list or a card grid.
//
// Palette — parchment #F3EFE3, ink #2B2A25, pine #33513F, flag red #C1442D,
// trail gold #C98A2C. Light page, not another dark console.
// Type — heavy uppercase slab-serif for signage-style headings, plain
// sans body, small-caps mono only for grid-reference tags.
// Signature — a flag hoisted up a pole on load; a dashed trail connecting
// eight waypoints, alternating left/right instead of stacking in one column.
// ---------------------------------------------------------------------------

const WAYPOINTS = [
  {
    ref: "N40.1",
    icon: Trophy,
    title: "Scoreboard updates the moment a flag is captured",
    description: "Rank shifts post live. No cache sitting between a solve and the board."
  },
  {
    ref: "N38.4",
    icon: Users,
    title: "One camp per team",
    description: "Solve history and progress live in one place your whole squad can see."
  },
  {
    ref: "N36.9",
    icon: Zap,
    title: "Every challenge pitches its own tent",
    description: "Instances spin up fresh and isolated on demand, sealed off from every other camp on the field."
  },
  {
    ref: "N34.2",
    icon: ListChecks,
    title: "Multi-leg challenges",
    description: "Chain sub-questions into one route — the flag only raises once the last leg checks out."
  },
  {
    ref: "N31.7",
    icon: Server,
    title: "Run camps yourself, from nxctl",
    description: "Bring a challenge environment up or strike it down straight from the CLI. No ticket required."
  },
  {
    ref: "N29.0",
    icon: CalendarDays,
    title: "More than one event on the field at once",
    description: "Separate scoring, separate rosters, same map — concurrent CTFs without crossing lines."
  },
  {
    ref: "N26.5",
    icon: Terminal,
    title: "Per-team flag templates",
    description: "Custom flag formats make a leaked or guessed submission easy to trace back to its camp."
  },
  {
    ref: "N24.1",
    icon: Shield,
    title: "Access control, gate to gate",
    description: "Role-based permissions and a hardened login flow guard every checkpoint on the platform."
  }
]

// ---------------------------------------------------------------------------
// Flag hoist — the flag rises up the pole on load and settles into a gentle
// wave. This replaces any decode/scramble gimmick with an actual physical
// gesture: raising a flag, since that's literally what the product is named for.
// ---------------------------------------------------------------------------
interface FlagHoistProps {
  text: string
}

function FlagHoist({ text }: FlagHoistProps) {
  const reduceMotion = useReducedMotion()

  return (
    <svg width="220" height="260" viewBox="0 0 220 260" className="shrink-0" aria-hidden="true">
      <line x1="40" y1="20" x2="40" y2="248" stroke="#2B2A25" strokeWidth="4" strokeLinecap="round" />
      <circle cx="40" cy="16" r="5" fill="#C98A2C" />
      <ellipse cx="40" cy="250" rx="20" ry="5" fill="#2B2A25" opacity="0.15" />
      <motion.g
        initial={{ y: 190, opacity: 0.4 }}
        animate={reduceMotion ? { y: 26, opacity: 1 } : { y: 26, opacity: 1, rotate: [0, 1.2, 0, -1.2, 0] }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : {
                y: { duration: 1.1, ease: "easeOut" },
                opacity: { duration: 0.6 },
                rotate: { duration: 3.4, repeat: Infinity, ease: "easeInOut", delay: 1.1 }
              }
        }
        style={{ transformOrigin: "40px 26px" }}
      >
        <path d="M 40 0 L 170 22 L 40 48 Z" fill="#C1442D" />
        <path d="M 40 0 L 170 22 L 40 48 Z" fill="#2B2A25" opacity="0.06" />
        <text
          x="45"
          y="28"
          fontFamily="ui-monospace, monospace"
          fontSize="5"
          fill="#C1442D"
          fontWeight="700"
        >
          {text}
        </text>
      </motion.g>
    </svg>
  )
}

export default function Home() {
  const { user, loading } = useAuth()
  const flagTarget = `KTCG{th1s_1s_wh3re_y0u_st4rt}`

  if (loading) {
    return <Loader fullscreen />
  }

  return (
    <PageBackground
      className="flex flex-col overflow-hidden bg-slate-950"
      selectionClassName={THEME_PRIMARY_SELECTION_CLASS}
    >
      {/* topographic contour lines instead of a dot-grid or scanlines */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.45]"
        style={{
          backgroundImage:
            "repeating-radial-gradient(circle at 15% 0%, transparent 0, transparent 90px, rgba(148,163,184,0.08) 91px, rgba(148,163,184,0.08) 93px), repeating-radial-gradient(circle at 100% 60%, transparent 0, transparent 110px, rgba(59,130,246,0.06) 111px, rgba(59,130,246,0.06) 113px)",
        }}
      />

      <main className="flex-1 flex flex-col items-center relative z-10 w-full px-6 py-14 lg:py-20">
        {/* HERO — asymmetric two-column: copy left, flag hoist right */}
        <section className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] items-center gap-10">
          <div className="flex flex-col items-start text-left">
            <motion.div
              initial={{ opacity: 0, rotate: -8, y: -6 }}
              animate={{ opacity: 1, rotate: -3, y: 0 }}
              className="inline-flex items-center gap-2 px-3 py-1.5 mb-7 bg-slate-900/95 border border-slate-700/70 shadow-sm"
              style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 8px 100%, 0 calc(100% - 8px))" }}
            >
              <span className="text-[10px] font-mono uppercase tracking-[0.15em] text-slate-300/70">
                grid ref · flag format
              </span>
              <span className="font-mono text-[11px] font-bold text-amber-300">
                {APP.flagFormat}
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              className="text-4xl sm:text-6xl mb-3 font-serif font-black uppercase tracking-tight text-slate-50 leading-[0.95]"
            >
              <BrandLogo name={APP.fullName} />
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 }}
              className="text-base sm:text-lg text-slate-300 max-w-md mb-9 leading-relaxed"
            >
              Isolated instances, multi-leg challenges, and event management
              that outlasts one weekend. A real field to run a CTF on, not a
              wiki with a scoreboard stapled to it.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.24 }}
              className="flex flex-row flex-wrap items-center gap-3"
            >
              <Link
                href={user ? "/challenges" : "/login"}
                className="group relative inline-flex items-center justify-center gap-2 pl-6 pr-8 py-3 text-sm font-bold text-white bg-amber-500 hover:bg-amber-400 transition-colors"
                style={{ clipPath: "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)" }}
              >
                {user ? "Back to camp" : "Plant your flag"}
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/info"
                className="px-6 py-3 text-sm font-bold text-slate-200 border-2 border-slate-700/70 hover:border-amber-300 hover:text-amber-300 transition-colors"
              >
                Scout the map
              </Link>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="flex justify-center lg:justify-end"
          >
            <FlagHoist text="KTCG{w3lc0m3_t0_th3_g4m3}" />
          </motion.div>
        </section>

        {/* WAYPOINT TRAIL — zigzag path with a dashed route down the middle */}
        <section className="w-full max-w-3xl mx-auto mt-24">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            className="text-center mb-12"
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber-300 mb-2">
              the route
            </p>
            <h2 className="text-2xl sm:text-3xl font-serif font-black uppercase text-slate-100">
              Eight waypoints, one field
            </h2>
          </motion.div>

          <div className="relative">
            <div
              className="hidden sm:block absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 border-l-2 border-dashed border-slate-700/40"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-3">
              {WAYPOINTS.map((wp, idx) => {
                const Icon = wp.icon
                const fromLeft = idx % 2 === 0
                return (
                  <motion.div
                    key={wp.ref}
                    initial={{ opacity: 0, x: fromLeft ? -16 : 16 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ delay: (idx % 4) * 0.05 }}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center"
                  >
                    <div className={fromLeft ? "sm:order-1 sm:text-right sm:pr-8" : "sm:order-2 sm:pl-8"}>
                      <div className={`group p-6 rounded-[1.75rem] bg-slate-900/95 border border-slate-700/70 shadow-2xl shadow-slate-950/30 backdrop-blur-xl hover:border-amber-400/30 transition-colors ${fromLeft ? "sm:ml-auto" : ""}`}>
                        <div className={`flex items-center gap-3 mb-4 ${fromLeft ? "sm:flex-row-reverse" : ""}`}>
                          <span className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-300 text-slate-950 text-[11px] font-bold shrink-0">
                            {idx + 1}
                          </span>
                          <Icon className="w-4 h-4 text-amber-300 shrink-0" />
                          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                            {wp.ref}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-100 mb-2">
                          {wp.title}
                        </h3>
                        <p className="text-[13px] text-slate-400 leading-relaxed">
                          {wp.description}
                        </p>
                      </div>
                    </div>
                    <div className={fromLeft ? "sm:order-2 hidden sm:block" : "sm:order-1 hidden sm:block"} aria-hidden="true" />
                  </motion.div>
                )
              })}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </PageBackground>
  )
}