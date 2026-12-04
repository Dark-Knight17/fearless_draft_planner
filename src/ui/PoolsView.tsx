import { useMemo, useState } from 'react'
import type { Dispatch } from 'react'
import type { Champion } from '../data/championParser'
import { getLockedChampions } from '../engine/rules'
import type { Series, Team } from '../engine/types'
import { ChampionTile } from './ChampionTile'
import type { ChampionTileStatus } from './ChampionTile'
import { FilterBar } from './FilterBar'
import { FilterDropdownChip } from './FilterDropdownChip'
import type { FilterDropdownChipOption } from './FilterDropdownChip'
import { Icon } from './Icon'
import { PoolMatrix } from './PoolMatrix'
import { TextField } from './TextField'
import { CHAMPION_CLASSES, filterByClass } from './championFilters'
import type { ChampionClass } from './championFilters'
import { filterChampions } from './championSearch'
import type { PoolAction, PoolCell, PoolState } from './poolBoard'
import { poolBoardReducer } from './poolBoard'
import {
  getChampionViewTransitionName,
  MAX_NAMED_CHAMPION_TILES,
  runWithTransition,
} from './viewTransition'

export interface PoolsViewProps {
  series: Series
  champions: readonly Champion[]
  lockGameMap: ReadonlyMap<string, number>
  poolState: PoolState
  onPoolAction: Dispatch<PoolAction>
}

const GRID_LIST_CLASSES =
  'grid grid-cols-3 gap-2 medium:grid-cols-5 medium:gap-3 expanded:grid-cols-7 large:grid-cols-10'

const CLASS_FILTER_OPTIONS: readonly FilterDropdownChipOption[] = [
  { value: 'all', label: 'All' },
  ...CHAMPION_CLASSES.map((championClass) => ({
    value: championClass,
    label: championClass,
  })),
]

export function PoolsView({
  series,
  champions,
  lockGameMap,
  poolState,
  onPoolAction,
}: PoolsViewProps) {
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

    const action: PoolAction = {
      type: 'addChampion',
      championId: champion.id,
    }
    const nextPoolState = poolBoardReducer(poolState, action)
    setFeedbackMessage(null)
    if (nextPoolState !== poolState) {
      setQuery('')
    }
    onPoolAction(action)
  }

  const defaultStatusPrompt =
    selectedCell === null
      ? 'Select a cell to start'
      : `Adding to ${teamNames[selectedCell.team]}, ${selectedCell.role}, ${selectedCell.prio}`

  const statusLineText = feedbackMessage ?? defaultStatusPrompt
  const selectedTeam = selectedCell?.team ?? null

  let statusBarAccentClasses =
    'border-outline-variant bg-surface-container text-on-surface-variant'
  if (feedbackMessage !== null) {
    statusBarAccentClasses =
      'border-outline bg-surface-container-high text-on-surface'
  } else if (selectedTeam === 'team1') {
    statusBarAccentClasses =
      'border-team1 bg-team1-container text-on-team1-container'
  } else if (selectedTeam === 'team2') {
    statusBarAccentClasses =
      'border-team2 bg-team2-container text-on-team2-container'
  }

  return (
    <div className="space-y-6">
      <details className="group rounded-medium bg-surface-container-low px-4 py-3">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-small py-0.5 text-label-large text-on-surface select-none focus-ring [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2.5">
            <Icon
              name="info"
              size={20}
              className="shrink-0 text-on-surface-variant"
            />
            <span>How pools work</span>
          </span>
          <Icon
            name="expand_more"
            size={20}
            className="shrink-0 text-on-surface-variant transition-transform duration-[var(--duration-short4)] ease-standard group-open:rotate-180"
          />
        </summary>
        <p className="mt-3 text-body-medium text-on-surface-variant">
          A pool is your shortlist of champions for each role, ranked by
          priority. High Prio: the champions you most want. Semi Prio: solid
          backups. Fearless Prio: picks that become important once the best ones
          are locked. Locked champions are crossed out, and the counts show what
          is left.
        </p>
      </details>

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

      <div className="space-y-4">
        <p
          aria-live="polite"
          className={`rounded-small border px-3.5 py-2 text-label-large transition-colors duration-[var(--duration-short4)] ease-standard ${statusBarAccentClasses}`}
        >
          {statusLineText}
        </p>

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
          }
        />
      </div>

      {filteredChampions.length === 0 ? (
        <p className="rounded-medium bg-surface-container-low px-4 py-12 text-center text-body-medium text-on-surface-variant">
          {emptyStateMessage}
        </p>
      ) : (
        <section aria-label="Pool champion picker">
          <ul className={GRID_LIST_CLASSES}>
            {filteredChampions.map((champion, index) => {
              const tileStatus: ChampionTileStatus =
                selectedCell !== null && selectedCellChampionIds.has(champion.id)
                  ? { kind: 'added', team: selectedCell.team }
                  : { kind: 'available' }
              const viewTransitionName =
                index < MAX_NAMED_CHAMPION_TILES
                  ? getChampionViewTransitionName('pools', champion.id)
                  : undefined

              return (
                <ChampionTile
                  key={champion.id}
                  champion={champion}
                  status={tileStatus}
                  selectedTeam={selectedTeam}
                  teamNames={teamNames}
                  lockedGameNumber={lockGameMap.get(champion.id)}
                  viewTransitionName={viewTransitionName}
                  unselectedTargetLabel="cell"
                  onClick={(champion, status) =>
                    handleChampionClick(champion, status)
                  }
                />
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
