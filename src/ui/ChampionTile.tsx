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
    lockedGameNumber,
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
        <span className="relative inline-flex aspect-square w-full max-w-[3.5rem] shrink-0 medium:max-w-16">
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
                  <Icon
                    name={presentation.overlayIcon}
                    size={14}
                    className="medium:h-4 medium:w-4"
                  />
                </span>
              </span>
            )}

          {presentation.markerTeam !== null && (
            <TeamMarker
              team={presentation.markerTeam}
              size="compact"
              className="pointer-events-none absolute top-0.5 right-0.5 shadow-level-1"
            />
          )}
        </span>

        <span className={presentation.nameClasses} title={champion.name}>
          {champion.name}
        </span>

        {presentation.showStatusLine && (
          <span aria-hidden="true" className={presentation.statusLabelClasses}>
            {presentation.statusIcon !== null && (
              <Icon
                name={presentation.statusIcon}
                size={presentation.statusIcon === 'lock' ? 14 : 12}
                className="shrink-0"
              />
            )}
            {presentation.statusLabel !== null && (
              <span
                className={
                  presentation.statusIcon === 'lock'
                    ? 'whitespace-nowrap'
                    : 'min-w-0 truncate'
                }
              >
                {presentation.statusLabel}
              </span>
            )}
          </span>
        )}

        {accessibleDescription !== null && (
          <span id={descriptionId} className="sr-only">
            {accessibleDescription}
          </span>
        )}
      </button>
    </li>
  )
}
