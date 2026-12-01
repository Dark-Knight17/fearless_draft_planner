import type { Champion } from '../data/championParser'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import type { PrioLevel, Role } from './poolBoard'
import { getPoolEntryPresentation } from './poolEntryClasses'

export interface PoolEntryProps {
  champion: Champion
  teamName: string
  role: Role
  prio: PrioLevel
  isLocked: boolean
  lockedGameNumber?: number
  onRemove: () => void
}

export function PoolEntry({
  champion,
  teamName,
  role,
  prio,
  isLocked,
  lockedGameNumber,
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

  return (
    <li title={presentation.tooltip} className={presentation.chipClasses}>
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
