import { useMemo, useRef, useState } from 'react'
import type { Champion } from '../data/championParser'
import type { SavedDraft } from '../data/seriesStorage'
import { getLockedChampions, recordGame } from '../engine/rules'
import type { Series, Team } from '../engine/types'
import { Button } from './Button'
import { ChampionGrid } from './ChampionGrid'
import { FilterChip, FilterChipGroup } from './FilterChip'
import { RecordGameBar } from './RecordGameBar'
import { TeamDraftCard } from './TeamDraftCard'
import { TextField } from './TextField'
import {
  CHAMPION_CLASSES,
  filterByClass,
  groupChampionsByStatus,
} from './championFilters'
import type { ChampionClass, StatusFilter } from './championFilters'
import { filterChampions } from './championSearch'
import { getChampionStatus } from './championStatus'
import type { ChampionStatus } from './championStatus'
import { draftToGame } from './draftConversion'
import { createInitialDraftState, draftSlotsReducer } from './draftSlots'
import type { DraftSlot, DraftState } from './draftSlots'
import {
  formatChampionClickMessage,
  formatDraftSlotMessage,
  formatEngineError,
  formatRecordedGameStatus,
} from './recordFeedback'

export interface DraftBoardProps {
  series: Series
  champions: readonly Champion[]
  lockGameMap: ReadonlyMap<string, number>
  initialDraft?: DraftState
  initialStatusMessage?: string | null
  onDraftChange?: (draft: SavedDraft) => void
  onRecordGame: (nextSeries: Series, announcement: string) => void
}

const STATUS_FILTER_OPTIONS: readonly {
  value: StatusFilter
  label: string
}[] = [
  { value: 'all', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'locked', label: 'Locked' },
  { value: 'banned', label: 'Banned' },
  { value: 'picked', label: 'Picked' },
]

export function DraftBoard({
  series,
  champions,
  lockGameMap,
  initialDraft,
  initialStatusMessage = null,
  onDraftChange,
  onRecordGame,
}: DraftBoardProps) {
  const [draftState, setDraftState] = useState<DraftState>(
    () => initialDraft ?? createInitialDraftState(),
  )
  const [query, setQuery] = useState('')
  const [selectedClass, setSelectedClass] = useState<ChampionClass | null>(null)
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('all')
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(
    initialStatusMessage,
  )
  const [selectedWinner, setSelectedWinner] = useState<Team | null>(null)
  const selectedSlotButtonRef = useRef<HTMLButtonElement>(null)

  const currentGameNumber = series.games.length + 1
  const lockedIds = useMemo(() => getLockedChampions(series), [series])
  const allPicksFilled =
    draftState.picks.team1.every((championId) => championId !== null) &&
    draftState.picks.team2.every((championId) => championId !== null)

  const teamNames: Record<Team, string> = {
    team1: series.team1Name,
    team2: series.team2Name,
  }

  const championsById = useMemo(
    () => new Map(champions.map((champion) => [champion.id, champion])),
    [champions],
  )

  const draftUsage = useMemo(
    () => ({ picks: draftState.picks, bans: draftState.bans }),
    [draftState.picks, draftState.bans],
  )

  const filteredBySearchAndClass = useMemo(
    () => filterByClass(filterChampions(champions, query), selectedClass),
    [champions, query, selectedClass],
  )

  const groups = useMemo(
    () =>
      groupChampionsByStatus(filteredBySearchAndClass, (championId) =>
        getChampionStatus(championId, draftUsage, lockedIds),
      ),
    [filteredBySearchAndClass, draftUsage, lockedIds],
  )

  const visibleCount =
    selectedStatus === 'all'
      ? filteredBySearchAndClass.length
      : groups[selectedStatus].length

  const trimmedQuery = query.trim()
  const emptyStateMessage =
    trimmedQuery.length === 0
      ? 'No champions match the selected filters.'
      : selectedClass === null && selectedStatus === 'all'
        ? `No champions match “${trimmedQuery}”. Try a different name.`
        : `No champions match “${trimmedQuery}” with the selected filters.`

  function handleSelectSlot(slot: DraftSlot | null) {
    setFeedbackMessage(null)
    setDraftState((current) =>
      draftSlotsReducer(current, { type: 'selectSlot', slot }),
    )
  }

  function handleClearSlot(slot: DraftSlot) {
    setFeedbackMessage(null)
    const nextState = draftSlotsReducer(draftState, {
      type: 'clearSlot',
      slot,
    })
    setDraftState(nextState)
    if (
      nextState.picks !== draftState.picks ||
      nextState.bans !== draftState.bans
    ) {
      onDraftChange?.({ picks: nextState.picks, bans: nextState.bans })
    }
  }

  function handleClearSelectedSlot() {
    const slot = draftState.selectedSlot
    if (slot === null) return

    handleClearSlot(slot)
    selectedSlotButtonRef.current?.focus()
  }

  function handleChampionClick(champion: Champion, status: ChampionStatus) {
    const clickMessage = formatChampionClickMessage({
      championName: champion.name,
      status,
      teamNames,
      hasSelectedSlot: draftState.selectedSlot !== null,
      lockedGameNumber: lockGameMap.get(champion.id),
    })

    if (clickMessage !== null) {
      setFeedbackMessage(clickMessage)
      return
    }

    setFeedbackMessage(null)
    const nextState = draftSlotsReducer(draftState, {
      type: 'assignChampion',
      championId: champion.id,
    })
    setDraftState(nextState)
    if (
      nextState.picks !== draftState.picks ||
      nextState.bans !== draftState.bans
    ) {
      onDraftChange?.({ picks: nextState.picks, bans: nextState.bans })
    }
  }

  function handleRecordGame() {
    if (selectedWinner === null) {
      return
    }

    const game = draftToGame(draftState, currentGameNumber, selectedWinner)
    if (game === null) {
      return
    }

    const result = recordGame(series, game)
    if (!result.ok) {
      setFeedbackMessage(
        formatEngineError(result.error, {
          teamNames,
          resolveChampionName: (championId) =>
            championsById.get(championId)?.name,
        }),
      )
      return
    }

    onRecordGame(
      result.value,
      formatRecordedGameStatus(result.value, currentGameNumber),
    )
  }

  const selectedSlot = draftState.selectedSlot
  const selectedSlotChampionId =
    selectedSlot === null
      ? null
      : (selectedSlot.kind === 'pick' ? draftState.picks : draftState.bans)[
          selectedSlot.team
        ][selectedSlot.index]
  const selectedSlotChampionName =
    selectedSlotChampionId === null
      ? null
      : (championsById.get(selectedSlotChampionId)?.name ??
        selectedSlotChampionId)
  const activeSlotPrompt =
    selectedSlot === null
      ? 'Select a slot to begin'
      : formatDraftSlotMessage({
          teamName: teamNames[selectedSlot.team],
          kind: selectedSlot.kind,
          slotNumber: selectedSlot.index + 1,
          championName: selectedSlotChampionName,
        })

  const statusLineText = feedbackMessage ?? activeSlotPrompt
  const selectedTeam = draftState.selectedSlot?.team ?? null

  let statusBarAccentClasses =
    'border-outline-variant bg-surface-container-high text-on-surface-variant'
  if (feedbackMessage !== null) {
    statusBarAccentClasses =
      'border-outline bg-surface-container-highest text-on-surface'
  } else if (selectedTeam === 'team1') {
    statusBarAccentClasses =
      'border-team1-container bg-team1-container text-on-team1-container'
  } else if (selectedTeam === 'team2') {
    statusBarAccentClasses =
      'border-team2-container bg-team2-container text-on-team2-container'
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 expanded:grid-cols-2">
        <TeamDraftCard
          team="team1"
          teamName={series.team1Name}
          picks={draftState.picks.team1}
          bans={draftState.bans.team1}
          selectedSlot={draftState.selectedSlot}
          selectedSlotButtonRef={selectedSlotButtonRef}
          championsById={championsById}
          onSelectSlot={handleSelectSlot}
          onClearSlot={handleClearSlot}
        />

        <TeamDraftCard
          team="team2"
          teamName={series.team2Name}
          picks={draftState.picks.team2}
          bans={draftState.bans.team2}
          selectedSlot={draftState.selectedSlot}
          selectedSlotButtonRef={selectedSlotButtonRef}
          championsById={championsById}
          onSelectSlot={handleSelectSlot}
          onClearSlot={handleClearSlot}
        />
      </div>

      <RecordGameBar
        gameNumber={currentGameNumber}
        teamNames={teamNames}
        allPicksFilled={allPicksFilled}
        selectedWinner={selectedWinner}
        onSelectWinner={setSelectedWinner}
        onRecord={handleRecordGame}
        onDisabledRecordClick={(reason) => setFeedbackMessage(reason)}
      />

      <div className="min-w-0">
        <div className="sticky top-[var(--draft-tab-row-height)] z-20 border-b border-outline-variant bg-surface medium:static medium:z-auto medium:border-0 medium:bg-surface/0">
          <div className="flex min-w-0 flex-col gap-3 medium:flex-row medium:items-center medium:justify-between medium:rounded-t-medium medium:border medium:border-b-0 medium:border-outline-variant medium:bg-surface-container medium:p-3.5">
            <div aria-live="polite" className="flex min-w-0 items-center gap-2">
              <p
                className={`min-w-0 flex-1 rounded-small border px-2.5 py-1 text-body-small font-medium transition medium:px-3.5 medium:py-2 medium:text-body-medium ${statusBarAccentClasses}`}
              >
                {statusLineText}
              </p>
              {selectedSlot !== null && selectedSlotChampionName !== null && (
                <Button
                  variant="text"
                  aria-label={`Clear ${teamNames[selectedSlot.team]} ${selectedSlot.kind} ${selectedSlot.index + 1}`}
                  onClick={handleClearSelectedSlot}
                  className="min-h-12 shrink-0 expanded:hidden"
                >
                  Clear
                </Button>
              )}
            </div>

            <div className="hidden items-center gap-3 medium:flex medium:justify-end">
              <TextField
                type="search"
                label="Search champions"
                leadingIcon="search"
                clearable
                value={query}
                onChange={setQuery}
                className="w-full medium:w-64"
              />
              <p className="shrink-0 text-body-medium text-on-surface-variant tabular-nums">
                {visibleCount} {visibleCount === 1 ? 'champion' : 'champions'}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-3.5 space-y-3.5 rounded-medium border border-outline-variant bg-surface-container p-3.5 medium:mt-0 medium:rounded-t-none medium:border-t-0">
          <div className="flex items-center gap-3 medium:hidden">
            <TextField
              type="search"
              label="Search champions"
              leadingIcon="search"
              clearable
              value={query}
              onChange={setQuery}
              className="w-full medium:w-64"
            />
            <p className="shrink-0 text-body-medium text-on-surface-variant tabular-nums">
              {visibleCount} {visibleCount === 1 ? 'champion' : 'champions'}
            </p>
          </div>

          <div className="flex flex-col gap-3 border-t border-outline-variant pt-3">
            <FilterChipGroup label="Class" mobileScrollable>
              <FilterChip
                selected={selectedClass === null}
                onClick={() => setSelectedClass(null)}
              >
                All
              </FilterChip>
              {CHAMPION_CLASSES.map((championClass) => (
                <FilterChip
                  key={championClass}
                  selected={selectedClass === championClass}
                  onClick={() => setSelectedClass(championClass)}
                >
                  {championClass}
                </FilterChip>
              ))}
            </FilterChipGroup>

            <FilterChipGroup label="Status" mobileScrollable>
              {STATUS_FILTER_OPTIONS.map((option) => (
                <FilterChip
                  key={option.value}
                  selected={selectedStatus === option.value}
                  onClick={() => setSelectedStatus(option.value)}
                >
                  {option.label}
                </FilterChip>
              ))}
            </FilterChipGroup>
          </div>
        </div>

        {visibleCount === 0 ? (
          <p className="rounded-small border border-outline-variant bg-surface-container px-4 py-12 text-center text-on-surface-variant">
            {emptyStateMessage}
          </p>
        ) : (
          <ChampionGrid
            groups={groups}
            statusFilter={selectedStatus}
            draftUsage={draftUsage}
            lockedIds={lockedIds}
            lockGameMap={lockGameMap}
            selectedTeam={selectedTeam}
            teamNames={teamNames}
            onChampionClick={handleChampionClick}
          />
        )}
      </div>
    </div>
  )
}
