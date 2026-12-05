import { useMemo, useRef, useState } from 'react'
import type { Champion } from '../data/championParser'
import type { SavedDraft } from '../data/seriesStorage'
import { getLockedChampions, recordGame } from '../engine/rules'
import type { Series, Team } from '../engine/types'
import { Button } from './Button'
import { Card } from './Card'
import { ChampionGrid } from './ChampionGrid'
import { ConnectedButtonGroup } from './ConnectedButtonGroup'
import { FilterBar } from './FilterBar'
import { FilterDropdownChip } from './FilterDropdownChip'
import type { FilterDropdownChipOption } from './FilterDropdownChip'
import { TeamDraftCard } from './TeamDraftCard'
import { TextField } from './TextField'
import { WinnerDialog } from './WinnerDialog'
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
import {
  createInitialDraftState,
  defaultFirstPick,
  draftSlotsReducer,
  getUsedChampionIds,
} from './draftSlots'
import type { DraftSlot, DraftState } from './draftSlots'
import { runWithTransition } from './viewTransition'
import { useDraftBoardHeight } from './useDraftBoardHeight'
import {
  formatChampionClickMessage,
  formatDraftStatusMessage,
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

const CLASS_FILTER_OPTIONS: readonly FilterDropdownChipOption[] = [
  { value: 'all', label: 'All' },
  ...CHAMPION_CLASSES.map((championClass) => ({
    value: championClass,
    label: championClass,
  })),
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
  const currentGameNumber = series.games.length + 1
  const [draftState, setDraftState] = useState<DraftState>(
    () =>
      initialDraft ??
      createInitialDraftState(defaultFirstPick(currentGameNumber)),
  )
  const [query, setQuery] = useState('')
  const [selectedClass, setSelectedClass] = useState<ChampionClass | null>(null)
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('all')
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(
    initialStatusMessage,
  )
  const selectedSlotButtonRef = useRef<HTMLButtonElement>(null)
  const draftBoardRef = useRef<HTMLDivElement>(null)

  useDraftBoardHeight(draftBoardRef)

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

  const hasVisibleChampions =
    selectedStatus === 'all'
      ? filteredBySearchAndClass.length > 0
      : groups[selectedStatus].length > 0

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

  function handleFirstPickChange(team: Team) {
    const nextState = draftSlotsReducer(draftState, {
      type: 'setFirstPick',
      team,
    })
    setDraftState(nextState)
    onDraftChange?.({
      picks: nextState.picks,
      bans: nextState.bans,
      firstPick: nextState.firstPick,
    })
  }

  function handleClearSlot(slot: DraftSlot) {
    const nextState = draftSlotsReducer(draftState, {
      type: 'clearSlot',
      slot,
    })
    runWithTransition('champion', () => {
      setFeedbackMessage(null)
      setDraftState(nextState)
    })
    if (
      nextState.picks !== draftState.picks ||
      nextState.bans !== draftState.bans
    ) {
      onDraftChange?.({
        picks: nextState.picks,
        bans: nextState.bans,
        firstPick: nextState.firstPick,
      })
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

    const nextState = draftSlotsReducer(draftState, {
      type: 'assignChampion',
      championId: champion.id,
    })
    runWithTransition('champion', () => {
      setFeedbackMessage(null)
      setDraftState(nextState)
    })
    if (
      nextState.picks !== draftState.picks ||
      nextState.bans !== draftState.bans
    ) {
      setQuery('')
      onDraftChange?.({
        picks: nextState.picks,
        bans: nextState.bans,
        firstPick: nextState.firstPick,
      })
    }
  }

  function handleRecordGame(winner: Team) {
    const game = draftToGame(draftState, currentGameNumber, winner)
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
  const draftStatus = formatDraftStatusMessage({
    firstPick: draftState.firstPick,
    selectedSlot,
    championName: selectedSlotChampionName,
    teamNames,
    hasAnyDraftEntry: getUsedChampionIds(draftState).size > 0,
    allPicksFilled,
  })
  const statusLineText = feedbackMessage ?? draftStatus.message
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
      <div className="space-y-0.5">
        <p className="text-label-small text-on-surface-variant">
          The first-pick team bans first and picks first.
        </p>
        <ConnectedButtonGroup
          name="draft-first-pick"
          ariaLabel="First pick"
          size="small"
          options={[
            {
              value: 'team1',
              label: series.team1Name,
              accent: 'team1',
            },
            {
              value: 'team2',
              label: series.team2Name,
              accent: 'team2',
            },
          ]}
          value={draftState.firstPick}
          onChange={handleFirstPickChange}
        />
      </div>

      <Card
        ref={draftBoardRef}
        variant="filled"
        className="sticky top-[var(--draft-tab-row-height)] z-20 isolate min-w-0 py-0 shadow-level-1 medium:static medium:top-auto medium:z-auto medium:isolation-auto medium:py-4 medium:shadow-level-0 medium:contents"
      >
        <div className="grid grid-cols-2 gap-0 medium:mb-6 medium:grid-cols-1 medium:gap-4 expanded:grid-cols-2">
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

        <WinnerDialog
          gameNumber={currentGameNumber}
          teamNames={teamNames}
          allPicksFilled={allPicksFilled}
          onRecord={handleRecordGame}
          onDisabledRecordClick={(reason) => setFeedbackMessage(reason)}
        />

        <div
          className="min-w-0 border-t border-outline-variant medium:border-0 medium:pt-0"
          style={{ viewTransitionName: 'draft-status' }}
        >
          <div
            aria-live="polite"
            aria-atomic="true"
            className="flex min-w-0 items-center gap-2"
          >
            <div className="min-w-0 flex-1">
              {draftStatus.caption !== null && (
                <p className="text-label-small text-on-surface-variant">
                  {draftStatus.caption}
                </p>
              )}
              <p
                className={`min-h-9 min-w-0 rounded-small border px-2.5 py-0 text-body-small font-medium transition medium:min-h-0 medium:px-3.5 medium:py-2 medium:text-body-medium ${statusBarAccentClasses}`}
              >
                {statusLineText}
              </p>
            </div>
            {selectedSlot !== null && selectedSlotChampionName !== null && (
              <Button
                variant="text"
                aria-label={`Clear ${teamNames[selectedSlot.team]} ${selectedSlot.kind} ${selectedSlot.index + 1}`}
                onClick={handleClearSelectedSlot}
                className="min-h-10 shrink-0 medium:min-h-12 expanded:hidden"
              >
                Clear
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div className="min-w-0">
        <div className="mt-3.5">
          <FilterBar
            search={
              <TextField
                type="search"
                label="Search champions"
                leadingIcon="search"
                clearable
                value={query}
                onChange={setQuery}
                className="min-w-0 w-full"
              />
            }
            filters={
              <>
                <FilterDropdownChip
                  label="Class"
                  value={selectedClass ?? 'all'}
                  options={CLASS_FILTER_OPTIONS}
                  onChange={(value) =>
                    runWithTransition('filter', () =>
                      setSelectedClass(
                        value === 'all' ? null : (value as ChampionClass),
                      ),
                    )
                  }
                />
                <FilterDropdownChip
                  label="Status"
                  value={selectedStatus}
                  options={STATUS_FILTER_OPTIONS}
                  onChange={(value) =>
                    runWithTransition('filter', () =>
                      setSelectedStatus(value as StatusFilter),
                    )
                  }
                />
              </>
            }
          />
        </div>

        <div className="mt-4">
          {!hasVisibleChampions ? (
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
    </div>
  )
}
