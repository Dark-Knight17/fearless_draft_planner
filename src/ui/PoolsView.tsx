import { useMemo, useRef, useState } from 'react'
import type { Dispatch } from 'react'
import type { Champion } from '../data/championParser'
import type { TendencyTimeWindow } from '../data/teamTendencies'
import { getLockedChampions } from '../engine/rules'
import type { Series, Team } from '../engine/types'
import type { ChampionTileStatus } from './ChampionTile'
import { Button } from './Button'
import { Card } from './Card'
import { Icon } from './Icon'
import { PoolCellSheet } from './PoolCellSheet'
import { PoolMatrix } from './PoolMatrix'
import type { ScoutingDataLoadProps } from './ScoutingDataLoadNotice'
import { TeamTendenciesPanel } from './TeamTendenciesPanel'
import type { PoolAction, PoolCell, PoolState } from './poolBoard'
import { getPoolSummary, poolBoardReducer } from './poolBoard'
import {
  getOpponentGamesByChampionId,
  isOpponentReadyInScouting,
} from './poolScouting'
import {
  formatPoolAddedAnnouncement,
  formatPoolAlreadyAddedAnnouncement,
  formatPoolRemovedAnnouncement,
} from './poolSheet'
import {
  DEFAULT_SCOUTING_FILTER,
  type LinkedScoutingContext,
  type ScoutingFilterState,
} from './scoutingFilter'

export interface PoolsViewProps {
  series: Series
  champions: readonly Champion[]
  lockGameMap: ReadonlyMap<string, number>
  poolState: PoolState
  scoutingContext?: LinkedScoutingContext | null
  scoutingFilter?: ScoutingFilterState
  dataLoadProps?: ScoutingDataLoadProps
  initialActiveTeam?: Team
  onOpenSeriesSettings?: (team?: Team) => void
  onScoutingWindowChange?: (window: TendencyTimeWindow) => void
  onScoutingCurrentRosterChange?: (currentRosterOnly: boolean) => void
  onPoolAction: Dispatch<PoolAction>
}

export function PoolsView({
  series,
  champions,
  lockGameMap,
  poolState,
  scoutingContext = null,
  scoutingFilter,
  dataLoadProps,
  initialActiveTeam = 'team1',
  onOpenSeriesSettings,
  onScoutingWindowChange,
  onScoutingCurrentRosterChange,
  onPoolAction,
}: PoolsViewProps) {
  const [activeTeam, setActiveTeam] = useState<Team>(initialActiveTeam)
  const [liveAnnouncement, setLiveAnnouncement] = useState('')
  const [sheetTriggerElement, setSheetTriggerElement] =
    useState<HTMLElement | null>(null)
  const poolsHeadingRef = useRef<HTMLHeadingElement | null>(null)

  const lockedIds = useMemo(() => getLockedChampions(series), [series])
  const championsById = useMemo(
    () => new Map(champions.map((champion) => [champion.id, champion])),
    [champions],
  )
  const knownChampionIds = useMemo(
    () => new Set(champions.map((champion) => champion.id)),
    [champions],
  )
  const effectiveScoutingFilter = scoutingFilter ?? DEFAULT_SCOUTING_FILTER
  const opponentGamesByChampionId = useMemo(
    () =>
      getOpponentGamesByChampionId(
        scoutingContext,
        activeTeam,
        effectiveScoutingFilter,
        championsById,
      ),
    [scoutingContext, activeTeam, effectiveScoutingFilter, championsById],
  )

  const teamNames: Record<Team, string> = {
    team1: series.team1Name,
    team2: series.team2Name,
  }

  const activeSheetCell = poolState.selectedCell
  const activeSheetSummary = useMemo(
    () =>
      activeSheetCell === null
        ? null
        : getPoolSummary(
            poolState.pools,
            activeSheetCell.team,
            lockedIds,
            knownChampionIds,
          ),
    [poolState.pools, activeSheetCell, lockedIds, knownChampionIds],
  )

  const activeSheetChampionIds =
    activeSheetCell === null
      ? []
      : poolState.pools[activeSheetCell.team][activeSheetCell.role][
          activeSheetCell.prio
        ]

  const activeSheetCount =
    activeSheetCell === null || activeSheetSummary === null
      ? { left: 0, total: 0 }
      : activeSheetSummary.cells[activeSheetCell.role][activeSheetCell.prio]

  function handleSelectTeam(nextTeam: Team) {
    setActiveTeam(nextTeam)
    if (
      poolState.selectedCell !== null &&
      poolState.selectedCell.team !== nextTeam
    ) {
      setSheetTriggerElement(null)
      onPoolAction({ type: 'selectCell', cell: null })
    }
  }

  function handleOpenCell(
    cell: PoolCell,
    triggerElement: HTMLElement | null,
  ) {
    setSheetTriggerElement(triggerElement)
    onPoolAction({ type: 'selectCell', cell })
  }

  function handleCloseSheet() {
    setSheetTriggerElement(null)
    onPoolAction({ type: 'selectCell', cell: null })
  }

  function handleRemoveChampion(cell: PoolCell, championId: string) {
    const currentEntries = poolState.pools[cell.team][cell.role][cell.prio]
    if (!currentEntries.includes(championId)) {
      return
    }

    onPoolAction({ type: 'removeChampion', cell, championId })
    const championName = championsById.get(championId)?.name ?? championId
    setLiveAnnouncement(
      formatPoolRemovedAnnouncement(
        championName,
        teamNames[cell.team],
        cell.role,
        cell.prio,
      ),
    )
  }

  function handleAddChampion(
    cell: PoolCell,
    champion: Champion,
    status: ChampionTileStatus,
  ): boolean {
    if (status.kind === 'added') {
      setLiveAnnouncement(
        formatPoolAlreadyAddedAnnouncement(
          champion.name,
          teamNames[cell.team],
          cell.role,
          cell.prio,
        ),
      )
      return false
    }

    const action: PoolAction = {
      type: 'addChampion',
      championId: champion.id,
    }
    const nextPoolState = poolBoardReducer(poolState, action)
    if (nextPoolState === poolState) {
      return false
    }

    onPoolAction(action)
    setLiveAnnouncement(
      formatPoolAddedAnnouncement(
        champion.name,
        teamNames[cell.team],
        cell.role,
        cell.prio,
      ),
    )
    return true
  }

  return (
    <div className="space-y-6">
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {liveAnnouncement}
      </div>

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
        hasLinkedOpponent={isOpponentReadyInScouting(
          scoutingContext,
          activeTeam,
        )}
        opponentGamesByChampionId={opponentGamesByChampionId}
        headingRef={poolsHeadingRef}
        onSelectTeam={handleSelectTeam}
        onOpenCell={handleOpenCell}
        onRemoveChampion={handleRemoveChampion}
      />

      {scoutingContext !== null && scoutingContext.hasAnyLink ? (
        <Card variant="filled" className="!p-3 medium:!p-4">
          <TeamTendenciesPanel
            scoutingContext={scoutingContext}
            plannerSeries={series}
            allSeries={scoutingContext.allSeries}
            hasDraftActions={scoutingContext.hasDraftActions}
            championsById={championsById}
            resolver={scoutingContext.resolver}
            controlledActiveTeam={activeTeam}
            onActiveTeamChange={handleSelectTeam}
            selectedWindow={effectiveScoutingFilter.window}
            onWindowChange={onScoutingWindowChange}
            currentRosterOnly={effectiveScoutingFilter.currentRosterOnly}
            onCurrentRosterOnlyChange={onScoutingCurrentRosterChange}
            onOpenSeriesSettings={onOpenSeriesSettings}
            dataLoadProps={dataLoadProps}
          />
        </Card>
      ) : (
        <div
          data-pools-scouting-prompt=""
          className="flex flex-wrap items-center justify-between gap-2 rounded-medium border border-outline-variant bg-surface-container-low px-4 py-2.5"
        >
          <p className="text-body-small text-on-surface-variant">
            Link teams in series settings to see scouting data
          </p>
          {onOpenSeriesSettings !== undefined && (
            <Button
              variant="text"
              onClick={() => onOpenSeriesSettings(activeTeam)}
            >
              Series settings
            </Button>
          )}
        </div>
      )}

      <PoolCellSheet
        cell={activeSheetCell}
        triggerElement={sheetTriggerElement}
        teamNames={teamNames}
        championIds={activeSheetChampionIds}
        count={activeSheetCount}
        champions={champions}
        championsById={championsById}
        lockedIds={lockedIds}
        lockGameMap={lockGameMap}
        scoutingContext={scoutingContext}
        scoutingFilter={scoutingFilter}
        dataLoadProps={dataLoadProps}
        onScoutingWindowChange={onScoutingWindowChange}
        onScoutingCurrentRosterChange={onScoutingCurrentRosterChange}
        onClose={handleCloseSheet}
        onMissingTriggerFocus={() => poolsHeadingRef.current?.focus()}
        onAddChampion={handleAddChampion}
        onRemoveChampion={handleRemoveChampion}
      />
    </div>
  )
}
