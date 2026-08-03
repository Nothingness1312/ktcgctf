import React from 'react'
import { cn } from '@/shared/lib/utils'
import { getChallengeFilterDirtyState } from '../lib'
import type {
  ChallengeEventFilterItem,
  ChallengeFilterSettings,
  ChallengeFilterState,
  ChallengeSortMode,
  EventSelectorValue,
} from '../types'
import ChallengeFilterControls from './challenge-filter-bar/ChallengeFilterControls'
import EventFilterPills from './challenge-filter-bar/EventFilterPills'

type Props = {
  filters: ChallengeFilterState
  events?: ChallengeEventFilterItem[]
  selectedEventId?: EventSelectorValue
  onEventChange?: (eventId: EventSelectorValue) => void
  hideAllEventOption?: boolean
  hideMainEventOption?: boolean
  includeEndedEvents?: boolean
  showEventState?: boolean
  eventNavigationMode?: 'scroll' | 'select'
  upcomingVisibilityWindowDays?: number | null
  settings?: ChallengeFilterSettings
  categories: string[]
  difficulties: string[]
  onFilterChange: (filters: any) => void
  onSettingsChange?: (settings: ChallengeFilterSettings) => void
  onClear: () => void
  showStatusFilter?: boolean
  showSearch?: boolean
  hideSidebarFiltersOnDesktop?: boolean
  sortMode?: ChallengeSortMode
  onSortModeChange?: () => void
  variant?: 'card' | 'flat'
}

export default function ChallengeFilterBar({
  filters,
  events,
  selectedEventId,
  onEventChange,
  hideAllEventOption = false,
  hideMainEventOption = false,
  includeEndedEvents = false,
  showEventState = true,
  eventNavigationMode = 'scroll',
  upcomingVisibilityWindowDays = 30,
  settings,
  categories,
  difficulties,
  onFilterChange,
  onSettingsChange,
  onClear,
  showStatusFilter = true,
  showSearch = true,
  hideSidebarFiltersOnDesktop = false,
  sortMode = 'default',
  onSortModeChange,
  variant = 'card',
}: Props) {
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const dirtyState = getChallengeFilterDirtyState(filters, selectedEventId)
  const showEventFilters = events && onEventChange

  return (
    <div
      data-tour="challenge-filter-bar"
      className={cn(
        'relative z-10 w-full overflow-hidden rounded-[24px] border border-slate-800/70 bg-[linear-gradient(135deg,rgba(15,23,42,0.98),rgba(8,15,26,0.96))] p-3 shadow-[0_16px_50px_rgba(2,6,23,0.28)]',
        variant === 'flat' && 'border-slate-800/50 bg-slate-950/50'
      )}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        {showEventFilters && (
          <EventFilterPills
            events={events}
            selectedEventId={selectedEventId}
            onEventChange={onEventChange}
            hideAllEventOption={hideAllEventOption}
            hideMainEventOption={hideMainEventOption}
            includeEndedEvents={includeEndedEvents}
            showEventState={showEventState}
            eventNavigationMode={eventNavigationMode}
            upcomingVisibilityWindowDays={upcomingVisibilityWindowDays}
            isEventDirty={dirtyState.isEventDirty}
            anyFilterDirty={dirtyState.anyFilterDirty}
            className="flex-1"
          />
        )}

        <ChallengeFilterControls
          filters={filters}
          settings={settings}
          categories={categories}
          difficulties={difficulties}
          dirtyState={dirtyState}
          settingsOpen={settingsOpen}
          showStatusFilter={showStatusFilter}
          hideSidebarFiltersOnDesktop={hideSidebarFiltersOnDesktop}
          sortMode={sortMode}
          showSearch={showSearch}
          onFilterChange={onFilterChange}
          onSettingsOpenChange={setSettingsOpen}
          onSettingsChange={onSettingsChange}
          onClear={onClear}
          onSortModeChange={onSortModeChange}
        />
      </div>
    </div>
  )
}
