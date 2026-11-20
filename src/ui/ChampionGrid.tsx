import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { ChampionTile } from './ChampionTile'
import { getChampionStatus } from './championStatus'
import type { ChampionStatus, DraftUsage } from './championStatus'

export interface ChampionGridProps {
  champions: readonly Champion[]
  draftUsage: DraftUsage
  lockedIds: ReadonlySet<string>
  selectedTeam: Team | null
  teamNames: Record<Team, string>
  onChampionClick: (champion: Champion, status: ChampionStatus) => void
}

export function ChampionGrid({
  champions,
  draftUsage,
  lockedIds,
  selectedTeam,
  teamNames,
  onChampionClick,
}: ChampionGridProps) {
  return (
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 xl:grid-cols-10">
      {champions.map((champion) => {
        const status = getChampionStatus(champion.id, draftUsage, lockedIds)

        return (
          <ChampionTile
            key={champion.id}
            champion={champion}
            status={status}
            selectedTeam={selectedTeam}
            teamNames={teamNames}
            onClick={onChampionClick}
          />
        )
      })}
    </ul>
  )
}
