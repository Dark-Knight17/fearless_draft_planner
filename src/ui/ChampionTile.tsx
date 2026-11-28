import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { Icon } from './Icon'
import { TeamMarker } from './TeamMarker'
import { getChampionTilePresentation } from './championTileClasses'
import type { ChampionTileStatus } from './championTileClasses'

export type { ChampionTileStatus } from './championTileClasses'

export interface ChampionTileProps<
  S extends ChampionTileStatus = ChampionTileStatus,
> {
  champion: Champion
  status: S
  selectedTeam: Team | null
  teamNames: Record<Team, string>
  lockedGameNumber?: number
  unselectedTargetLabel?: 'slot' | 'cell'
  onClick: (champion: Champion, status: S) => void
}

export function ChampionTile<
  S extends ChampionTileStatus = ChampionTileStatus,
>({
  champion,
  status,
  selectedTeam,
  teamNames,
  lockedGameNumber,
  unselectedTargetLabel = 'slot',
  onClick,
}: ChampionTileProps<S>) {
  const isUnavailable = status.kind !== 'available'
  const presentation = getChampionTilePresentation({
    status,
    selectedTeam,
    lockedGameNumber,
  })

  let ariaLabel = `${champion.name}, available`
  let tooltip: string | undefined

  if (status.kind === 'picked') {
    const ownerName = teamNames[status.team]
    ariaLabel = `${champion.name}, picked by ${ownerName} this game`
    tooltip = `Picked by ${ownerName} this game`
  } else if (status.kind === 'added') {
    ariaLabel = `${champion.name}, already added to this cell`
    tooltip = 'Already added to this cell'
  } else if (status.kind === 'banned') {
    const ownerName = teamNames[status.team]
    ariaLabel = `${champion.name}, banned by ${ownerName} this game`
    tooltip = `Banned by ${ownerName} this game`
  } else if (status.kind === 'locked') {
    const lockedReason =
      lockedGameNumber !== undefined
        ? `locked for the rest of the series (picked in Game ${lockedGameNumber})`
        : 'locked for the rest of the series'
    ariaLabel = `${champion.name}, ${lockedReason}`
    tooltip =
      lockedGameNumber !== undefined
        ? `Locked for the rest of the series (picked in Game ${lockedGameNumber})`
        : 'Locked for the rest of the series'
  } else if (lockedGameNumber !== undefined) {
    tooltip = `Locked for the rest of the series (picked in Game ${lockedGameNumber})`
    ariaLabel =
      selectedTeam === null
        ? unselectedTargetLabel === 'cell'
          ? `${champion.name}, locked for the rest of the series (picked in Game ${lockedGameNumber}), select a cell to add`
          : `${champion.name}, locked for the rest of the series (picked in Game ${lockedGameNumber}), select a slot to assign`
        : `${champion.name}, available, locked for the rest of the series (picked in Game ${lockedGameNumber})`
  } else if (selectedTeam === null) {
    ariaLabel =
      unselectedTargetLabel === 'cell'
        ? `${champion.name}, available, select a cell to add`
        : `${champion.name}, available, select a slot to assign`
  }

  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-disabled={isUnavailable ? 'true' : undefined}
        aria-label={ariaLabel}
        title={tooltip}
        onClick={() => onClick(champion, status)}
        className={presentation.tileClasses}
      >
        <span className="relative inline-flex h-16 w-16 shrink-0">
          <img
            src={champion.iconUrl}
            alt={champion.name}
            loading="lazy"
            width={64}
            height={64}
            className={presentation.imageClasses}
          />

          {presentation.overlayIcon !== null &&
            presentation.overlayClasses !== null && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-small"
              >
                <span className={presentation.overlayClasses}>
                  <Icon name={presentation.overlayIcon} size={18} />
                </span>
              </span>
            )}

          {presentation.markerTeam !== null && (
            <TeamMarker
              team={presentation.markerTeam}
              className="pointer-events-none absolute -top-1.5 -right-1.5 shadow-level-1"
            />
          )}
        </span>

        <span className={presentation.nameClasses}>{champion.name}</span>

        <span aria-hidden="true" className={presentation.statusLabelClasses}>
          {presentation.statusIcon !== null && (
            <Icon
              name={presentation.statusIcon}
              size={14}
              className="shrink-0"
            />
          )}
          {presentation.statusLabel !== null && (
            <span className="truncate">{presentation.statusLabel}</span>
          )}
        </span>
      </button>
    </li>
  )
}
