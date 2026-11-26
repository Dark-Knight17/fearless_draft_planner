import { useId, useMemo, useState } from 'react'
import type { Dispatch } from 'react'
import type { Champion } from '../data/championParser'
import { getLockedChampions } from '../engine/rules'
import type { Series, Team } from '../engine/types'
import { ChampionTile } from './ChampionTile'
import type { ChampionTileStatus } from './ChampionTile'
import { PoolMatrix } from './PoolMatrix'
import { CHAMPION_CLASSES, filterByClass } from './championFilters'
import type { ChampionClass } from './championFilters'
import { filterChampions } from './championSearch'
import type { PoolAction, PoolCell, PoolState } from './poolBoard'

export interface PoolsViewProps {
  series: Series
  champions: readonly Champion[]
  lockGameMap: ReadonlyMap<string, number>
  poolState: PoolState
  onPoolAction: Dispatch<PoolAction>
}

const GRID_LIST_CLASSES =
  'grid grid-cols-3 gap-3 medium:grid-cols-5 expanded:grid-cols-7 large:grid-cols-10'

function getFilterChipClasses(isActive: boolean): string {
  return `rounded-full border px-3 py-1 text-xs transition focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none ${
    isActive
      ? 'border-slate-200 bg-slate-200 font-semibold text-slate-950 shadow-sm'
      : 'border-slate-700 bg-slate-950/80 font-medium text-slate-300 hover:border-slate-500 hover:bg-slate-900 hover:text-slate-100'
  }`
}

export function PoolsView({
  series,
  champions,
  lockGameMap,
  poolState,
  onPoolAction,
}: PoolsViewProps) {
  const filterGroupId = useId()
  const classLabelId = `${filterGroupId}-pool-class`

  const [activeTeam, setActiveTeam] = useState<Team>('team1')
  const [query, setQuery] = useState('')
  const [selectedClass, setSelectedClass] = useState<ChampionClass | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)

  const lockedIds = useMemo(() => getLockedChampions(series), [series])
  const championsById = useMemo(
    () => new Map(champions.map((champion) => [champion.id, champion])),
    [champions],
  )
  const knownChampionIds = useMemo(
    () => new Set(champions.map((champion) => champion.id)),
    [champions],
  )

  const teamNames: Record<Team, string> = {
    team1: series.team1Name,
    team2: series.team2Name,
  }

  const selectedCell = poolState.selectedCell
  const selectedCellChampionIds = useMemo(() => {
    if (selectedCell === null) {
      return new Set<string>()
    }

    return new Set(
      poolState.pools[selectedCell.team][selectedCell.role][selectedCell.prio],
    )
  }, [poolState.pools, selectedCell])

  const filteredChampions = useMemo(
    () => filterByClass(filterChampions(champions, query), selectedClass),
    [champions, query, selectedClass],
  )

  const trimmedQuery = query.trim()
  const emptyStateMessage =
    trimmedQuery.length === 0
      ? 'No champions match the selected filters.'
      : selectedClass === null
        ? `No champions match “${trimmedQuery}”. Try a different name.`
        : `No champions match “${trimmedQuery}” with the selected filters.`

  function handleSelectTeam(nextTeam: Team) {
    setFeedbackMessage(null)
    setActiveTeam(nextTeam)
    if (
      poolState.selectedCell !== null &&
      poolState.selectedCell.team !== nextTeam
    ) {
      onPoolAction({ type: 'selectCell', cell: null })
    }
  }

  function handleSelectCell(cell: PoolCell | null) {
    setFeedbackMessage(null)
    onPoolAction({ type: 'selectCell', cell })
  }

  function handleRemoveChampion(cell: PoolCell, championId: string) {
    setFeedbackMessage(null)
    onPoolAction({ type: 'removeChampion', cell, championId })
  }

  function handleChampionClick(champion: Champion, status: ChampionTileStatus) {
    if (selectedCell === null) {
      setFeedbackMessage(`Select a cell before adding ${champion.name}`)
      return
    }

    if (status.kind === 'added') {
      setFeedbackMessage(
        `${champion.name} is already added to ${teamNames[selectedCell.team]}, ${selectedCell.role}, ${selectedCell.prio}`,
      )
      return
    }

    setFeedbackMessage(null)
    onPoolAction({ type: 'addChampion', championId: champion.id })
  }

  const defaultStatusPrompt =
    selectedCell === null
      ? 'Select a cell to start'
      : `Adding to ${teamNames[selectedCell.team]}, ${selectedCell.role}, ${selectedCell.prio}`

  const statusLineText = feedbackMessage ?? defaultStatusPrompt
  const selectedTeam = selectedCell?.team ?? null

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
      <PoolMatrix
        activeTeam={activeTeam}
        teamNames={teamNames}
        poolState={poolState}
        lockedIds={lockedIds}
        lockGameMap={lockGameMap}
        knownChampionIds={knownChampionIds}
        championsById={championsById}
        onSelectTeam={handleSelectTeam}
        onSelectCell={handleSelectCell}
        onRemoveChampion={handleRemoveChampion}
      />

      <div className="space-y-3.5 rounded-xl border border-slate-800/90 bg-slate-900/50 p-3.5">
        <div className="flex flex-col gap-3 medium:flex-row medium:items-center medium:justify-between">
          <p
            aria-live="polite"
            className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition ${statusBarAccentClasses}`}
          >
            {statusLineText}
          </p>

          <div className="flex items-center gap-3 medium:justify-end">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search champions…"
              aria-label="Search champions for pool"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none medium:w-64"
            />
            <p className="shrink-0 text-sm text-slate-400 tabular-nums">
              {filteredChampions.length}{' '}
              {filteredChampions.length === 1 ? 'champion' : 'champions'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3">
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
      </div>

      {filteredChampions.length === 0 ? (
        <p className="rounded-lg border border-slate-800 bg-slate-900/60 px-4 py-12 text-center text-slate-300">
          {emptyStateMessage}
        </p>
      ) : (
        <section aria-label="Pool champion picker">
          <ul className={GRID_LIST_CLASSES}>
            {filteredChampions.map((champion) => {
              const tileStatus: ChampionTileStatus =
                selectedCell !== null && selectedCellChampionIds.has(champion.id)
                  ? { kind: 'added', team: selectedCell.team }
                  : { kind: 'available' }

              return (
                <ChampionTile
                  key={champion.id}
                  champion={champion}
                  status={tileStatus}
                  selectedTeam={selectedTeam}
                  teamNames={teamNames}
                  lockedGameNumber={lockGameMap.get(champion.id)}
                  unselectedTargetLabel="cell"
                  onClick={handleChampionClick}
                />
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
