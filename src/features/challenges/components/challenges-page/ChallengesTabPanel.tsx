'use client'

import { Sparkles } from 'lucide-react'
import APP from '@/config'
import type { useChallengesPageData } from '../../hooks/useChallengesPageData'
import { useChallengeStats } from '../../hooks/useChallengeStats'
import ChallengeFilterBar from '../ChallengeFilterBar'
import DesktopChallengeFilterSidebar from '../challenge-filter-bar/DesktopChallengeFilterSidebar'
import ChallengeListContent from './ChallengeListContent'
import ChallengePageTabs from './ChallengePageTabs'

type ChallengesPageData = ReturnType<typeof useChallengesPageData>

type ChallengesTabPanelProps = {
  data: ChallengesPageData
}

export default function ChallengesTabPanel({
  data,
}: ChallengesTabPanelProps) {
  const myStats = useChallengeStats(data.user, data.challenges, data.eventId)

  return (
    <div className="flex flex-col gap-6">
      <div className="overflow-hidden rounded-[28px] border border-slate-800/70 bg-[linear-gradient(135deg,rgba(15,23,42,0.98),rgba(8,15,26,0.96))] p-5 shadow-[0_20px_70px_rgba(2,6,23,0.35)] sm:p-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C98A2C]/25 bg-[#C98A2C]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#F2C97D]">
            <Sparkles className="h-3.5 w-3.5" />
            Challenge board
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Every challenge is a new mission.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-7 text-slate-400 sm:text-base">
            Solve problems, collect flags, and sharpen your skills.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[176px_minmax(0,1fr)] xl:gap-8 2xl:gap-10 xl:items-start">
        <div className="relative z-30 flex flex-col gap-4 xl:sticky xl:top-[80px] xl:self-start 2xl:gap-5 [will-change:transform]">
          <ChallengePageTabs
            currentTab={data.currentTab}
            onTabChange={data.setCurrentTab}
            showSummary={false}
            iconOnly
            compact
            className="xl:w-[176px]"
          />

          <DesktopChallengeFilterSidebar
            filters={data.filters}
            categories={data.categories}
            difficulties={data.difficulties}
            onFilterChange={data.setFilters}
            stats={myStats}
          />
        </div>

        <div className="min-w-0 space-y-4 2xl:space-y-5 [will-change:transform]">
          <ChallengeFilterBar
            filters={data.filters}
            events={data.enrichedEvents}
            selectedEventId={data.eventId}
            onEventChange={data.attemptEventSelect}
            sortMode={data.sortMode}
            onSortModeChange={() => data.setSortMode((prev) => prev === 'default' ? 'newest' : 'default')}
            hideMainEventOption={APP.hideEventMain}
            showSearch={true}
            settings={data.filterSettings}
            categories={data.categories}
            difficulties={data.difficulties}
            onFilterChange={data.setFilters}
            onSettingsChange={data.setFilterSettings}
            onClear={() => data.setFilters({ status: 'all', category: 'all', difficulty: 'all', search: '', feature: 'N' })}
            hideSidebarFiltersOnDesktop
          />

          <div data-tour="challenge-list" data-challenge-list-anchor className="min-w-0">
            <ChallengeListContent
              initialLoading={data.initialLoading}
              eventMembershipLoading={data.eventMembershipLoading}
              eventMembershipEventId={data.eventMembership?.event_id}
              eventId={data.eventId}
              eventJoinBlocked={data.eventJoinBlocked}
              filteredChallenges={data.filteredChallenges}
              challenges={data.challenges}
              sortedFilteredChallenges={data.sortedFilteredChallenges}
              grouped={data.grouped}
              orderedKeys={data.orderedKeys}
              layoutMode={data.layoutMode}
              filterSettings={data.filterSettings}
              selectedEventObj={data.selectedEventObj}
              selectedEventStart={data.selectedEventStart}
              selectedEventNotStarted={data.selectedEventNotStarted}
              selectedEventEnded={data.selectedEventEnded}
              nowDate={data.nowDate}
              formatRemaining={data.formatRemaining}
              onOpenChallenge={data.openChallenge}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
