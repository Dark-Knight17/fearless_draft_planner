import { useState } from 'react'
import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { ChampionTile } from './ChampionTile'
import type { GroupedChampions, StatusFilter } from './championFilters'
import { getChampionStatus } from './championStatus'
import type { ChampionStatus, DraftUsage } from './championStatus'
import {
  getChampionViewTransitionName,
  MAX_NAMED_CHAMPION_TILES,
} from './viewTransition'

export interface ChampionGridProps {
  groups: GroupedChampions
  statusFilter: StatusFilter
  draftUsage: DraftUsage
  lockedIds: ReadonlySet<string>
  lockGameMap: ReadonlyMap<string, number>
  selectedTeam: Team | null
  teamNames: Record<Team, string>
  onChampionClick: (champion: Champion, status: ChampionStatus) => void
}

const GRID_LIST_CLASSES =
  'grid grid-cols-3 gap-2 medium:grid-cols-5 medium:gap-3 expanded:grid-cols-7 large:grid-cols-10'

const STATUS_LABELS: Record<Exclude<StatusFilter, 'all'>, string> = {
  available: 'Available',
  locked: 'Locked',
  banned: 'Banned',
  picked: 'Picked',
}

export function ChampionGrid({
  groups,
  statusFilter,
  draftUsage,
  lockedIds,
  lockGameMap,
  selectedTeam,
  teamNames,
  onChampionClick,
}: ChampionGridProps) {
  const [isNotAvailableOpen, setIsNotAvailableOpen] = useState(true)

  function renderTileList(
    champions: readonly Champion[],
    tileOffset: number,
  ) {
    return (
      <ul className={GRID_LIST_CLASSES}>
        {champions.map((champion, index) => {
          const status = getChampionStatus(champion.id, draftUsage, lockedIds)
          const viewTransitionName =
            tileOffset + index < MAX_NAMED_CHAMPION_TILES
              ? getChampionViewTransitionName('draft', champion.id)
              : undefined

          return (
            <ChampionTile
              key={champion.id}
              champion={champion}
              status={status}
              selectedTeam={selectedTeam}
              teamNames={teamNames}
              lockedGameNumber={lockGameMap.get(champion.id)}
              viewTransitionName={viewTransitionName}
              onClick={(champion, status) => onChampionClick(champion, status)}
            />
          )
        })}
      </ul>
    )
  }

  if (statusFilter !== 'all') {
    const champions = groups[statusFilter]
    if (champions.length === 0) {
      return null
    }

    const label = STATUS_LABELS[statusFilter]
    return (
      <section aria-label={`${label} champions`} className="space-y-3">
        <h3 className="text-title-small text-on-surface">
          {label} ({champions.length})
        </h3>
        {renderTileList(champions, 0)}
      </section>
    )
  }

  const unavailableSubgroups = [
    {
      key: 'locked',
      label: 'Locked',
      champions: groups.locked,
      tileOffset: groups.available.length,
    },
    {
      key: 'banned',
      label: 'Banned',
      champions: groups.banned,
      tileOffset: groups.available.length + groups.locked.length,
    },
    {
      key: 'picked',
      label: 'Picked',
      champions: groups.picked,
      tileOffset:
        groups.available.length + groups.locked.length + groups.banned.length,
    },
  ] as const

  const notAvailableCount =
    groups.locked.length + groups.banned.length + groups.picked.length

  return (
    <div className="space-y-6">
      {groups.available.length > 0 && (
        <section aria-label="Available champions" className="space-y-3">
          <h3 className="text-title-small text-on-surface">
            Available ({groups.available.length})
          </h3>
          {renderTileList(groups.available, 0)}
        </section>
      )}

      {notAvailableCount > 0 && (
        <details
          open={isNotAvailableOpen}
          onToggle={(event) => setIsNotAvailableOpen(event.currentTarget.open)}
          className="rounded-medium border border-outline-variant bg-surface-container-lowest p-4"
        >
          <summary className="cursor-pointer rounded-extra-small px-1 py-0.5 text-title-small text-on-surface select-none focus-ring">
            Not available ({notAvailableCount})
          </summary>

          <div className="mt-4 space-y-5">
            {unavailableSubgroups.map(
              (subgroup) =>
                subgroup.champions.length > 0 && (
                  <section
                    key={subgroup.key}
                    aria-label={`${subgroup.label} champions`}
                    className="space-y-3"
                  >
                    <h4 className="text-label-large text-on-surface-variant">
                      {subgroup.label} ({subgroup.champions.length})
                    </h4>
                    {renderTileList(subgroup.champions, subgroup.tileOffset)}
                  </section>
                ),
            )}
          </div>
        </details>
      )}
    </div>
  )
}
