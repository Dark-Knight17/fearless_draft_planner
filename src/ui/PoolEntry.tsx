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
  const showOpponentTag =
    opponentGames !== undefined && opponentGames >= MIN_OPPONENT_TAG_GAMES
  const presentation = getPoolEntryPresentation({
    championName: champion.name,
    teamName,
    role,
    prio,
    isLocked,
    lockedGameNumber,
    hasOpponentTag: showOpponentTag,
  })

  const primaryRowContent = (
    <>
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

      <span data-chip-name="" className={presentation.nameClasses}>
        {champion.name}
      </span>

      <IconButton
        size="compact"
        icon="close"
        label={presentation.removeLabel}
        title={`Remove ${champion.name}`}
        onClick={onRemove}
        className="pointer-events-auto"
      />
    </>
  )

  if (!showOpponentTag) {
    return (
      <li title={presentation.tooltip} className={presentation.chipClasses}>
        {primaryRowContent}
      </li>
    )
  }

  return (
    <li title={presentation.tooltip} className={presentation.chipClasses}>
      <span
        data-chip-primary-row=""
        className="flex h-8 min-w-0 items-center gap-1"
      >
        {primaryRowContent}
      </span>

      <span
        data-opponent-tag=""
        className="-mt-1 block pl-7 pr-2 text-label-small leading-tight tabular-nums text-on-surface-variant"
      >
        <span aria-hidden="true">Opp {opponentGames}</span>
        <span className="sr-only">
          Opponent picked in {opponentGames} games
        </span>
      </span>
    </li>
  )
}
