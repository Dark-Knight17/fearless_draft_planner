import { useMemo, useState } from 'react'
import type { Dispatch } from 'react'
import type { Champion } from '../data/championParser'
import { getLockedChampions } from '../engine/rules'
import type { Series, Team } from '../engine/types'
import { PoolMatrix } from './PoolMatrix'
import type { PoolAction, PoolCell, PoolState } from './poolBoard'

export interface PoolsViewProps {
  series: Series
  champions: readonly Champion[]
  poolState: PoolState
  onPoolAction: Dispatch<PoolAction>
}

export function PoolsView({
  series,
  champions,
  poolState,
  onPoolAction,
}: PoolsViewProps) {
  const [activeTeam, setActiveTeam] = useState<Team>('team1')

  const lockedIds = useMemo(() => getLockedChampions(series), [series])
  const championsById = useMemo(
    () => new Map(champions.map((champion) => [champion.id, champion])),
    [champions],
  )

  const teamNames: Record<Team, string> = {
    team1: series.team1Name,
    team2: series.team2Name,
  }

  function handleSelectTeam(nextTeam: Team) {
    setActiveTeam(nextTeam)
    if (
      poolState.selectedCell !== null &&
      poolState.selectedCell.team !== nextTeam
    ) {
      onPoolAction({ type: 'selectCell', cell: null })
    }
  }

  function handleSelectCell(cell: PoolCell | null) {
    onPoolAction({ type: 'selectCell', cell })
  }

  function handleRemoveChampion(cell: PoolCell, championId: string) {
    onPoolAction({ type: 'removeChampion', cell, championId })
  }

  return (
    <div className="space-y-6">
      <PoolMatrix
        activeTeam={activeTeam}
        teamNames={teamNames}
        poolState={poolState}
        lockedIds={lockedIds}
        championsById={championsById}
        onSelectTeam={handleSelectTeam}
        onSelectCell={handleSelectCell}
        onRemoveChampion={handleRemoveChampion}
      />
    </div>
  )
}
