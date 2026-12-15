import type { Champion } from '../data/championParser'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import type { PrioLevel, Role } from './poolBoard'
import { getPoolEntryPresentation } from './poolEntryClasses'
import { MIN_OPPONENT_TAG_GAMES } from './poolScouting'

export interface PoolEntryProps {
  champion: Champion
  teamName: string
  role: Role
  prio: PrioLevel
  isLocked: boolean
  lockedGameNumber?: number
  opponentGames?: number
  onRemove: () => void
}

export function PoolEntry({
  champion,
  teamName,
  role,
  prio,
  isLocked,
  lockedGameNumber,
  opponentGames,
  onRemove,
}: PoolEntryProps) {
  const presentation = getPoolEntryPresentation({
    championName: champion.name,
    teamName,
    role,
    prio,
    isLocked,
    lockedGameNumber,
  })
  const showOpponentTag =
    opponentGames !== undefined && opponentGames >= MIN_OPPONENT_TAG_GAMES
  const chipClasses = showOpponentTag
    ? `${presentation.chipClasses} !h-auto min-h-8 flex-wrap py-0.5`
    : presentation.chipClasses

  return (
    <li title={presentation.tooltip} className={chipClasses}>
      <span className="relative inline-flex h-6 w-6 shrink-0">
        <img
          src={champion.iconUrl}
          alt=""
          loading="lazy"
          width={24}
          height={24}
          className={presentation.avatarClasses}
        />

        {presentation.lockedAccessibleLabel !== null && (
          <span className={presentation.lockBadgeClasses}>
            <Icon
              name="lock"
              size={12}
              label={presentation.lockedAccessibleLabel}
            />
          </span>
        )}
      </span>

      <span className={presentation.nameClasses}>{champion.name}</span>

      {showOpponentTag && (
        <span
          data-opponent-tag=""
          className="shrink-0 rounded-extra-small border border-outline-variant bg-surface-container-highest px-1.5 py-0.5 text-label-small tabular-nums text-on-surface-variant"
        >
          <span aria-hidden="true">Opp {opponentGames}</span>
          <span className="sr-only">
            Opponent picked in {opponentGames} games
          </span>
        </span>
      )}

      <IconButton
        size="compact"
        icon="close"
        label={presentation.removeLabel}
        title={`Remove ${champion.name}`}
        onClick={onRemove}
        className="pointer-events-auto"
      />
    </li>
  )
}
