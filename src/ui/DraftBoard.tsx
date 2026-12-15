import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Champion } from '../data/championParser'
import type { SavedDraft } from '../data/seriesStorage'
import { getLockedChampions, recordGame } from '../engine/rules'
import type { Series, Team } from '../engine/types'
import { Button } from './Button'
import { Card } from './Card'
import { ChampionGrid } from './ChampionGrid'
import { CompactDraftStrip } from './CompactDraftStrip'
import { ConfirmDialog } from './ConfirmDialog'
import { ConnectedButtonGroup } from './ConnectedButtonGroup'
import { FilterBar } from './FilterBar'
import { FilterDropdownChip } from './FilterDropdownChip'
import type { FilterDropdownChipOption } from './FilterDropdownChip'
import { PinnedDraftStack } from './PinnedDraftStack'
import { TeamDraftCard } from './TeamDraftCard'
import { TextField } from './TextField'
import { WinnerDialog } from './WinnerDialog'
import {
  formatBoardModeAnnouncement,
  getCompactStripSummary,
} from './boardMode'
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
  findFirstEmptySlot,
  hasAnyFilledSlot,
} from './draftSlots'
import type { DraftSlot, DraftState } from './draftSlots'
import {
  PINNED_DRAFT_TOOLBAR_TRANSITION_CLASS,
  runWithTransition,
} from './viewTransition'
import { usePhoneBoardMode } from './usePhoneBoardMode'
import { usePinnedStackHeight } from './usePinnedStackHeight'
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
  isActive?: boolean
  initialDraft?: DraftState
  initialStatusMessage?: string | null
  autoFocusFirstTurn?: boolean
  onDidAutoFocusFirstTurn?: () => void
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

function areAllPicksFilled(state: DraftState): boolean {
  return (
    state.picks.team1.every((championId) => championId !== null) &&
    state.picks.team2.every((championId) => championId !== null)
  )
}

export function DraftBoard({
  series,
  champions,
  lockGameMap,
  isActive = true,
  initialDraft,
  initialStatusMessage = null,
  autoFocusFirstTurn = false,
  onDidAutoFocusFirstTurn,
  onDraftChange,
  onRecordGame,
}: DraftBoardProps) {
  const currentGameNumber = series.games.length + 1
  const [draftState, setDraftState] = useState<DraftState>(
    () =>
      initialDraft ??
      createInitialDraftState(defaultFirstPick(series, currentGameNumber)),
  )
  const [query, setQuery] = useState('')
  const [selectedClass, setSelectedClass] = useState<ChampionClass | null>(null)
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('all')
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>(
    initialStatusMessage ?? '',
  )
  const [confirmingClearDraft, setConfirmingClearDraft] = useState(false)
  const boardId = useId()
  const firstPickLabelId = useId()
  const selectedSlotButtonRef = useRef<HTMLButtonElement>(null)
  const firstPickGroupRef = useRef<HTMLDivElement>(null)
  const pinnedStackRef = useRef<HTMLDivElement>(null)
  const championsCardRef = useRef<HTMLDivElement>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)

  usePinnedStackHeight(pinnedStackRef, toolbarRef)

  useEffect(() => {
    if (!autoFocusFirstTurn) {
      return
    }
    const rafId = window.requestAnimationFrame(() => {
      selectedSlotButtonRef.current?.focus()
      onDidAutoFocusFirstTurn?.()
    })
    return () => window.cancelAnimationFrame(rafId)
  }, [autoFocusFirstTurn, onDidAutoFocusFirstTurn])
  const {
    collapsed: isBoardCollapsed,
    handleSearchFocus,
    handleSearchBlur,
    handleToggle: togglePhoneBoardMode,
  } = usePhoneBoardMode(
    pinnedStackRef,
    championsCardRef,
    (previousMode, nextMode) => {
      const announcement = formatBoardModeAnnouncement(previousMode, nextMode)
      if (announcement !== null) {
        setLiveAnnouncement(announcement)
      }
    },
  )

  const lockedIds = useMemo(() => getLockedChampions(series), [series])
  const allPicksFilled = areAllPicksFilled(draftState)
  const hasFilledSlot = hasAnyFilledSlot(draftState)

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

  function getSlotChampionName(
    state: DraftState,
    slot: DraftSlot | null,
  ): string | null {
    if (slot === null) {
      return null
    }
    const championId = (slot.kind === 'pick' ? state.picks : state.bans)[
      slot.team
    ][slot.index]
    if (championId === null) {
      return null
    }
    return championsById.get(championId)?.name ?? championId
  }

  function handleSelectSlot(slot: DraftSlot | null) {
    const nextState = draftSlotsReducer(draftState, {
      type: 'selectSlot',
      slot,
    })
    setDraftState(nextState)
    setLiveAnnouncement(
      formatDraftStatusMessage({
        type: 'selectSlot',
        firstPick: nextState.firstPick,
        slot: nextState.selectedSlot,
        championName: getSlotChampionName(nextState, nextState.selectedSlot),
        teamNames,
        allPicksFilled: areAllPicksFilled(nextState),
      }),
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
    const clearedChampionName = getSlotChampionName(draftState, slot)
    const nextState = draftSlotsReducer(draftState, {
      type: 'clearSlot',
      slot,
    })
    const changed =
      nextState.picks !== draftState.picks || nextState.bans !== draftState.bans
    if (!changed || clearedChampionName === null) {
      return
    }

    const announcement = formatDraftStatusMessage({
      type: 'clearSlot',
      championName: clearedChampionName,
      slot,
      teamNames,
    })
    runWithTransition('draft-clear', isActive, () => {
      setDraftState(nextState)
      setLiveAnnouncement(announcement)
    })
    onDraftChange?.({
      picks: nextState.picks,
      bans: nextState.bans,
      firstPick: nextState.firstPick,
    })
  }

  function handleClearSelectedSlot(slot: DraftSlot) {
    selectedSlotButtonRef.current?.focus()
    handleClearSlot(slot)
  }

  function focusFirstPickGroup() {
    const target =
      firstPickGroupRef.current?.querySelector<HTMLInputElement>(
        'input[type="radio"]:checked',
      ) ??
      firstPickGroupRef.current?.querySelector<HTMLInputElement>(
        'input[type="radio"]',
      )
    target?.focus()
  }

  function handleConfirmClearDraft() {
    const nextState = draftSlotsReducer(draftState, { type: 'resetDraft' })
    setConfirmingClearDraft(false)
    setDraftState(nextState)
    setLiveAnnouncement(formatDraftStatusMessage({ type: 'resetDraft' }))
    onDraftChange?.({
      picks: nextState.picks,
      bans: nextState.bans,
      firstPick: nextState.firstPick,
    })
  }

  function handleChampionClick(champion: Champion, status: ChampionStatus) {
    const clickMessage = formatChampionClickMessage({
      championName: champion.name,
      status,
      teamNames,
      lockedGameNumber: lockGameMap.get(champion.id),
    })

    if (clickMessage !== null) {
      setLiveAnnouncement(clickMessage)
      return
    }

    const placedSlot =
      draftState.selectedSlot ?? findFirstEmptySlot(draftState)
    const nextState = draftSlotsReducer(draftState, {
      type: 'assignChampion',
      championId: champion.id,
    })
    const changed =
      nextState.picks !== draftState.picks || nextState.bans !== draftState.bans
    const announcement =
      changed && placedSlot !== null
        ? formatDraftStatusMessage({
            type: 'placeChampion',
            firstPick: nextState.firstPick,
            championName: champion.name,
            placedSlot,
            nextSlot: nextState.selectedSlot,
            teamNames,
            allPicksFilled: areAllPicksFilled(nextState),
          })
        : null
    const applyDraftUpdate = () => {
      setDraftState(nextState)
      if (announcement !== null) {
        setLiveAnnouncement(announcement)
      }
    }
    if (changed && placedSlot !== null) {
      const trigger = placedSlot.kind === 'ban' ? 'draft-ban' : 'draft-pick'
      runWithTransition(trigger, isActive, applyDraftUpdate)
    } else {
      applyDraftUpdate()
    }
    if (changed) {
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
      setLiveAnnouncement(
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

  const selectedTeam =
    (draftState.selectedSlot ?? findFirstEmptySlot(draftState))?.team ?? null

  const compactStripSummary = getCompactStripSummary(draftState, teamNames)

  function handleExpandBoardFromStrip() {
    const activeEl = document.activeElement
    const moveFocusToBoard =
      activeEl instanceof HTMLElement && activeEl.matches(':focus-visible')
    togglePhoneBoardMode()
    if (moveFocusToBoard) {
      window.requestAnimationFrame(() => {
        const target =
          selectedSlotButtonRef.current ??
          pinnedStackRef.current?.querySelector<HTMLButtonElement>(
            `#${CSS.escape(boardId)} button[aria-pressed]`,
          )
        target?.focus({ preventScroll: true })
      })
    }
  }

  return (
    <div className="min-w-0">
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {liveAnnouncement}
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span
          id={firstPickLabelId}
          className="shrink-0 text-label-large text-on-surface-variant"
        >
          First pick
        </span>
        <div ref={firstPickGroupRef} className="inline-flex max-w-full">
          <ConnectedButtonGroup
            name="draft-first-pick"
            ariaLabelledBy={firstPickLabelId}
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
        {hasFilledSlot && (
          <Button
            variant="text"
            aria-label="Clear draft"
            onClick={() => setConfirmingClearDraft(true)}
            className="shrink-0"
          >
            Clear draft
          </Button>
        )}
      </div>

      <PinnedDraftStack
        ref={pinnedStackRef}
        boardId={boardId}
        collapsed={isBoardCollapsed}
        compactStrip={
          <CompactDraftStrip
            summary={compactStripSummary}
            championsById={championsById}
            controlsId={boardId}
            expanded={!isBoardCollapsed}
            onExpand={handleExpandBoardFromStrip}
          />
        }
        board={
          <Card variant="filled" padding="compact" className="min-w-0">
            <div className="grid grid-cols-2 gap-0">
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
                onClearSelectedSlot={handleClearSelectedSlot}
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
                onClearSelectedSlot={handleClearSelectedSlot}
              />
            </div>
          </Card>
        }
      />

      <Card
        ref={championsCardRef}
        variant="filled"
        surface="low"
        padding="compact"
        className="min-w-0 isolate pin:overflow-clip"
      >
        <div
          ref={toolbarRef}
          className={`${PINNED_DRAFT_TOOLBAR_TRANSITION_CLASS} min-w-0 border-b border-outline-variant pb-3 pin:sticky pin:top-[calc(var(--draft-tab-row-height)+var(--pinned-stack-height,0px))] pin:z-10 pin:-mx-3 pin:-mt-3 pin:bg-surface-container-low pin:px-3 pin:pt-3 short:static short:top-auto short:z-auto`}
        >
          <FilterBar
            inlineOnCompact
            search={
              <TextField
                type="search"
                label="Search"
                leadingIcon="search"
                clearable
                value={query}
                onChange={setQuery}
                onFocus={handleSearchFocus}
                onBlur={handleSearchBlur}
                className="min-w-0 w-full"
              />
            }
            filters={
              <>
                <FilterDropdownChip
                  compact
                  label="Class"
                  value={selectedClass ?? 'all'}
                  options={CLASS_FILTER_OPTIONS}
                  onChange={(value) =>
                    runWithTransition('draft-class-filter', isActive, () =>
                      setSelectedClass(
                        value === 'all' ? null : (value as ChampionClass),
                      ),
                    )
                  }
                />
                <FilterDropdownChip
                  compact
                  label="Status"
                  value={selectedStatus}
                  options={STATUS_FILTER_OPTIONS}
                  onChange={(value) =>
                    runWithTransition('draft-status-filter', isActive, () =>
                      setSelectedStatus(value as StatusFilter),
                    )
                  }
                />
              </>
            }
          />
        </div>

        <div className="mt-3 min-w-0">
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
      </Card>

      <ConfirmDialog
        open={confirmingClearDraft}
        title="Clear this draft?"
        body={`This removes all picks and bans for Game ${currentGameNumber}. Recorded games are not affected.`}
        confirmLabel="Clear draft"
        onConfirm={handleConfirmClearDraft}
        onCancel={() => setConfirmingClearDraft(false)}
        onMissingTriggerFocus={focusFirstPickGroup}
      />

      <WinnerDialog
        gameNumber={currentGameNumber}
        teamNames={teamNames}
        allPicksFilled={allPicksFilled}
        onRecord={handleRecordGame}
      />
    </div>
  )
}
