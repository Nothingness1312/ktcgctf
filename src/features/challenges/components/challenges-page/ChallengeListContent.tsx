'use client'

import { Lock } from 'lucide-react'
import APP from '@/config'
import { EmptyState, PageLoader } from '@/shared/components'
import type { ChallengeWithSolve } from '@/shared/types'
import type { ChallengeFilterSettings, EventSelectorValue } from '../../types'
import { CHALLENGE_LAYOUT_MODES, type ChallengeLayoutMode } from '../../lib'
import ChallengeCard from '../ChallengeCard'
import ChallengeEmptyState from './ChallengeEmptyState'

type ChallengeListContentProps = {
  initialLoading: boolean
  eventMembershipLoading: boolean
  eventMembershipEventId?: string | null
  eventId: EventSelectorValue
  eventJoinBlocked: boolean
  filteredChallenges: ChallengeWithSolve[]
  challenges: ChallengeWithSolve[]
  sortedFilteredChallenges: ChallengeWithSolve[]
  grouped: Record<string, ChallengeWithSolve[]>
  orderedKeys: string[]
  layoutMode: ChallengeLayoutMode
  filterSettings: ChallengeFilterSettings
  selectedEventObj: unknown
  selectedEventStart: Date | null
  selectedEventNotStarted: boolean
  selectedEventEnded: boolean
  nowDate: Date
  formatRemaining: (ms: number) => string
  onOpenChallenge: (challenge: ChallengeWithSolve) => void
}

export default function ChallengeListContent({
  initialLoading,
  eventMembershipLoading,
  eventMembershipEventId,
  eventId,
  eventJoinBlocked,
  filteredChallenges,
  challenges,
  sortedFilteredChallenges,
  grouped,
  orderedKeys,
  layoutMode,
  filterSettings,
  selectedEventObj,
  selectedEventStart,
  selectedEventNotStarted,
  selectedEventEnded,
  nowDate,
  formatRemaining,
  onOpenChallenge,
}: ChallengeListContentProps) {

  if (initialLoading) {
    return <PageLoader />
  }

  if (eventMembershipLoading && eventMembershipEventId !== eventId) {
    return <PageLoader />
  }

  if (eventJoinBlocked) {
    return (
      <EmptyState
        icon={<Lock className="w-full h-full" />}
        title="Access Restricted"
        description="Please join the event to unlock these challenges."
        containerHeight="py-16"
      />
    )
  }

  if (filteredChallenges.length === 0) {
    return (
      <ChallengeEmptyState
        eventId={eventId}
        selectedEventObj={selectedEventObj}
        selectedEventStart={selectedEventStart}
        selectedEventNotStarted={selectedEventNotStarted}
        selectedEventEnded={selectedEventEnded}
        nowDate={nowDate}
        challengesCount={challenges.length}
        formatRemaining={formatRemaining}
      />
    )
  }

  if (layoutMode === CHALLENGE_LAYOUT_MODES.COMPACT) {
    return (
      <div className="rounded-[24px] border border-slate-800/70 bg-slate-950/45 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] sm:p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 auto-rows-max md:gap-5">
          {sortedFilteredChallenges.map((challenge) => (
            <div
              key={challenge.id}
              className="challenge-card-reveal relative w-full overflow-visible"
            >
              <ChallengeCard
                challenge={challenge}
                highlightTeamSolves={filterSettings.highlightTeamSolves}
                onOpenChallenge={onOpenChallenge}
              />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (layoutMode === CHALLENGE_LAYOUT_MODES.CATEGORY_COMPACT) {
    const categoryOrderedChallenges = orderedKeys.flatMap((category) => grouped[category] ?? [])

    return (
      <div className="rounded-[24px] border border-slate-800/70 bg-slate-950/45 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] sm:p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 auto-rows-max md:gap-5">
          {categoryOrderedChallenges.map((challenge) => (
            <div
              key={challenge.id}
              className="challenge-card-reveal relative w-full overflow-visible"
            >
              <ChallengeCard
                challenge={challenge}
                highlightTeamSolves={filterSettings.highlightTeamSolves}
                onOpenChallenge={onOpenChallenge}
              />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {orderedKeys.map((category) => {
        const categoryChallenges = grouped[category] ?? []

        if (categoryChallenges.length === 0) return null

        return (
          <section
            key={category}
            className="rounded-[24px] border border-slate-800/70 bg-slate-950/45 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] sm:p-5"
          >
            <div className="mb-5 flex items-center gap-3 border-b border-slate-800/70 pb-3">
              <div className="h-6 w-1.5 rounded-full bg-[#C98A2C]" />
              <h2 className="text-lg font-semibold uppercase tracking-[0.2em] text-slate-200 sm:text-xl">
                {eventId === 'all' && String(category).toLowerCase() === 'intro'
                  ? `Intro (${String(APP.eventMainLabel || 'Main')})`
                  : category}
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 auto-rows-max md:gap-5">
              {categoryChallenges.map((challenge) => (
                <div
                  key={challenge.id}
                  className="challenge-card-reveal relative w-full overflow-visible"
                >
                  <ChallengeCard
                    challenge={challenge}
                    highlightTeamSolves={filterSettings.highlightTeamSolves}
                    onOpenChallenge={onOpenChallenge}
                  />
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
