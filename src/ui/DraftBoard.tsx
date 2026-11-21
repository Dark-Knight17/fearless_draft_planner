import { useMemo, useReducer, useState } from 'react'
import type { Champion } from '../data/championParser'
import { getLockedChampions, recordGame } from '../engine/rules'
import type { Series, Team } from '../engine/types'
import { ChampionGrid } from './ChampionGrid'
import { RecordGameBar } from './RecordGameBar'
import { TeamDraftCard } from './TeamDraftCard'
import { filterChampions } from './championSearch'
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
  onRecordGame: (nextSeries: Series, announcement: string) => void
}

export function DraftBoard({
  series,
  champions,
  initialDraft,
  initialStatusMessage = null,
  onRecordGame,
}: DraftBoardProps) {
  const [draftState, dispatch] = useReducer(
    draftSlotsReducer,
    initialDraft,
    (seedDraft) => seedDraft ?? createInitialDraftState(),
  )
  const [query, setQuery] = useState('')
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(
    initialStatusMessage,
  )
  const [selectedWinner, setSelectedWinner] = useState<Team | null>(null)

  const currentGameNumber = series.games.length + 1
  const lockedIds = getLockedChampions(series)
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

  const filteredChampions = useMemo(
    () => filterChampions(champions, query),
    [champions, query],
  )

  function handleSelectSlot(slot: DraftSlot | null) {
    setFeedbackMessage(null)
    dispatch({ type: 'selectSlot', slot })
  }

  function handleClearSlot(slot: DraftSlot) {
    setFeedbackMessage(null)
    dispatch({ type: 'clearSlot', slot })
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
    dispatch({ type: 'assignChampion', championId: champion.id })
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

      <div className="flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-slate-900/50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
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
          <p className="shrink-0 text-sm text-slate-400">
            {filteredChampions.length}{' '}
            {filteredChampions.length === 1 ? 'champion' : 'champions'}
          </p>
        </div>
      </div>

      {filteredChampions.length === 0 ? (
        <p className="rounded-lg border border-slate-800 bg-slate-900/60 px-4 py-12 text-center text-slate-300">
          No champions match &ldquo;{query.trim()}&rdquo;. Try a different name.
        </p>
      ) : (
        <ChampionGrid
          champions={filteredChampions}
          draftUsage={draftState}
          lockedIds={lockedIds}
          selectedTeam={selectedTeam}
          teamNames={teamNames}
          onChampionClick={handleChampionClick}
        />
      )}
    </div>
  )
}
