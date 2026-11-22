import { useId, useMemo, useState } from 'react'
import type { Champion } from '../data/championParser'
import type { SavedDraft } from '../data/seriesStorage'
import { getLockedChampions, recordGame } from '../engine/rules'
import type { Series, Team } from '../engine/types'
import { ChampionGrid } from './ChampionGrid'
import { RecordGameBar } from './RecordGameBar'
import { TeamDraftCard } from './TeamDraftCard'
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
import { formatEngineError, formatRecordedGameStatus } from './recordFeedback'

export interface DraftBoardProps {
  series: Series
  champions: readonly Champion[]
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

function getFilterChipClasses(isActive: boolean): string {
  return `rounded-full border px-3 py-1 text-xs transition focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none ${
    isActive
      ? 'border-slate-200 bg-slate-200 font-semibold text-slate-950 shadow-sm'
      : 'border-slate-700 bg-slate-950/80 font-medium text-slate-300 hover:border-slate-500 hover:bg-slate-900 hover:text-slate-100'
  }`
}

export function DraftBoard({
  series,
  champions,
  initialDraft,
  initialStatusMessage = null,
  onDraftChange,
  onRecordGame,
}: DraftBoardProps) {
  const filterGroupId = useId()
  const classLabelId = `${filterGroupId}-class`
  const statusLabelId = `${filterGroupId}-status`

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

  function handleChampionClick(champion: Champion, status: ChampionStatus) {
    if (status.kind === 'locked') {
      setFeedbackMessage(
        `${champion.name} is locked for the rest of the series`,
      )
      return
    }

    if (status.kind === 'picked') {
      setFeedbackMessage(
        `${champion.name} is already picked by ${teamNames[status.team]} this game`,
      )
      return
    }

    if (status.kind === 'banned') {
      setFeedbackMessage(
        `${champion.name} is already banned by ${teamNames[status.team]} this game`,
      )
      return
    }

    if (draftState.selectedSlot === null) {
      setFeedbackMessage(
        `Select a pick or ban slot before choosing ${champion.name}`,
      )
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

  const activeSlotPrompt =
    draftState.selectedSlot === null
      ? 'Select a slot to begin'
      : `Choose a champion for ${teamNames[draftState.selectedSlot.team]} ${draftState.selectedSlot.kind} ${draftState.selectedSlot.index + 1}`

  const statusLineText = feedbackMessage ?? activeSlotPrompt
  const selectedTeam = draftState.selectedSlot?.team ?? null

  let statusBarAccentClasses =
    'border-slate-800 bg-slate-900/80 text-slate-300'
  if (feedbackMessage !== null) {
    statusBarAccentClasses =
      'border-slate-600 bg-slate-800/90 text-slate-100'
  } else if (selectedTeam === 'team1') {
    statusBarAccentClasses =
      'border-emerald-500/45 bg-emerald-950/30 text-emerald-200'
  } else if (selectedTeam === 'team2') {
    statusBarAccentClasses =
      'border-amber-500/45 bg-amber-950/30 text-amber-200'
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <TeamDraftCard
          team="team1"
          teamName={series.team1Name}
          picks={draftState.picks.team1}
          bans={draftState.bans.team1}
          selectedSlot={draftState.selectedSlot}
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
      />

      <div className="space-y-3.5 rounded-xl border border-slate-800/90 bg-slate-900/50 p-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p
            aria-live="polite"
            className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition ${statusBarAccentClasses}`}
          >
            {statusLineText}
          </p>

          <div className="flex items-center gap-3 sm:justify-end">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search champions…"
              aria-label="Search champions"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none sm:w-64"
            />
            <p className="shrink-0 text-sm text-slate-400 tabular-nums">
              {visibleCount} {visibleCount === 1 ? 'champion' : 'champions'}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-slate-800/80 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              id={classLabelId}
              className="w-12 shrink-0 text-xs font-semibold tracking-wider text-slate-400 uppercase"
            >
              Class
            </span>
            <div
              role="group"
              aria-labelledby={classLabelId}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                aria-pressed={selectedClass === null}
                onClick={() => setSelectedClass(null)}
                className={getFilterChipClasses(selectedClass === null)}
              >
                All
              </button>
              {CHAMPION_CLASSES.map((championClass) => {
                const isActive = selectedClass === championClass
                return (
                  <button
                    key={championClass}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedClass(championClass)}
                    className={getFilterChipClasses(isActive)}
                  >
                    {championClass}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              id={statusLabelId}
              className="w-12 shrink-0 text-xs font-semibold tracking-wider text-slate-400 uppercase"
            >
              Status
            </span>
            <div
              role="group"
              aria-labelledby={statusLabelId}
              className="flex flex-wrap items-center gap-1.5"
            >
              {STATUS_FILTER_OPTIONS.map((option) => {
                const isActive = selectedStatus === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedStatus(option.value)}
                    className={getFilterChipClasses(isActive)}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {visibleCount === 0 ? (
        <p className="rounded-lg border border-slate-800 bg-slate-900/60 px-4 py-12 text-center text-slate-300">
          {emptyStateMessage}
        </p>
      ) : (
        <ChampionGrid
          groups={groups}
          statusFilter={selectedStatus}
          draftUsage={draftUsage}
          lockedIds={lockedIds}
          selectedTeam={selectedTeam}
          teamNames={teamNames}
          onChampionClick={handleChampionClick}
        />
      )}
    </div>
  )
}
