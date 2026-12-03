import { useId } from 'react'
import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { Icon } from './Icon'
import { TeamMarker } from './TeamMarker'
import {
  getChampionTileAccessibleDescription,
  getChampionTileAriaLabel,
  getChampionTilePresentation,
} from './championTileClasses'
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
  viewTransitionName?: string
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
  viewTransitionName,
  onClick,
}: ChampionTileProps<S>) {
  const descriptionId = useId()
  const isUnavailable = status.kind !== 'available'
  const presentation = getChampionTilePresentation({
    status,
    selectedTeam,
    lockedGameNumber,
  })
  const ariaLabel = getChampionTileAriaLabel(
    champion.name,
    presentation.statusLabel,
  )
  const accessibleDescription = getChampionTileAccessibleDescription({
    status,
    teamNames,
    selectedTeam,
    lockedGameNumber,
    unselectedTargetLabel,
  })
  const tooltip =
    status.kind === 'available' && lockedGameNumber === undefined
      ? undefined
      : accessibleDescription?.replace(/\.$/, '')

  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-disabled={isUnavailable ? 'true' : undefined}
        aria-label={ariaLabel}
        aria-describedby={
          accessibleDescription === null ? undefined : descriptionId
        }
        title={tooltip}
        style={
          viewTransitionName === undefined ? undefined : { viewTransitionName }
        }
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

        {accessibleDescription !== null && (
          <span id={descriptionId} className="sr-only">
            {accessibleDescription}
          </span>
        )}
      </button>
    </li>
  )
}
