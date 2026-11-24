import { useState } from 'react'
import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { ChampionTile } from './ChampionTile'
import type { GroupedChampions, StatusFilter } from './championFilters'
import { getChampionStatus } from './championStatus'
import type { ChampionStatus, DraftUsage } from './championStatus'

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
  'grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 xl:grid-cols-10'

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

  function renderTileList(champions: readonly Champion[]) {
    return (
      <ul className={GRID_LIST_CLASSES}>
        {champions.map((champion) => {
          const status = getChampionStatus(champion.id, draftUsage, lockedIds)

          return (
            <ChampionTile
              key={champion.id}
              champion={champion}
              status={status}
              selectedTeam={selectedTeam}
              teamNames={teamNames}
              lockedGameNumber={lockGameMap.get(champion.id)}
              onClick={onChampionClick}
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
        <h3 className="text-sm font-semibold text-slate-200">
          {label} ({champions.length})
        </h3>
        {renderTileList(champions)}
      </section>
    )
  }

  const unavailableSubgroups = [
    { key: 'locked', label: 'Locked', champions: groups.locked },
    { key: 'banned', label: 'Banned', champions: groups.banned },
    { key: 'picked', label: 'Picked', champions: groups.picked },
  ] as const

  const notAvailableCount =
    groups.locked.length + groups.banned.length + groups.picked.length

  return (
    <div className="space-y-6">
      {groups.available.length > 0 && (
        <section aria-label="Available champions" className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Available ({groups.available.length})
          </h3>
          {renderTileList(groups.available)}
        </section>
      )}

      {notAvailableCount > 0 && (
        <details
          open={isNotAvailableOpen}
          onToggle={(event) => setIsNotAvailableOpen(event.currentTarget.open)}
          className="rounded-xl border border-slate-800/90 bg-slate-900/40 p-4"
        >
          <summary className="cursor-pointer rounded-md px-1 py-0.5 text-sm font-semibold text-slate-200 select-none focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none">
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
                    <h4 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                      {subgroup.label} ({subgroup.champions.length})
                    </h4>
                    {renderTileList(subgroup.champions)}
                  </section>
                ),
            )}
          </div>
        </details>
      )}
    </div>
  )
}
