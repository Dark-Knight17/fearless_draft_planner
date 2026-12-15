import type { PrioLevel, Role } from './poolBoard'

export interface PoolEntryPresentationInput {
  championName: string
  teamName: string
  role: Role
  prio: PrioLevel
  isLocked: boolean
  lockedGameNumber?: number
  hasOpponentTag?: boolean
}

export interface PoolEntryPresentation {
  chipClasses: string
  avatarClasses: string
  lockBadgeClasses: string
  nameClasses: string
  lockedAccessibleLabel: string | null
  tooltip: string
  removeLabel: string
}

const BASE_CHIP_CLASSES =
  'isolate inline-flex h-8 max-w-full min-w-0 items-center gap-1 rounded-small border border-outline-variant pl-1 transition-colors duration-[var(--duration-short4)] ease-standard'

const BASE_TAGGED_CHIP_CLASSES =
  'isolate inline-flex max-w-full min-w-0 flex-col rounded-small border border-outline-variant pl-1 pb-1 transition-colors duration-[var(--duration-short4)] ease-standard'

const BASE_AVATAR_CLASSES =
  'h-6 w-6 rounded-full bg-surface-container-highest object-cover transition-[filter,opacity] duration-[var(--duration-short4)] ease-standard'

const LOCK_BADGE_CLASSES =
  'absolute -right-1 -bottom-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-surface-container-highest text-on-surface ring-1 ring-outline-variant'

const BASE_NAME_CLASSES =
  'min-w-0 flex-1 truncate text-label-large transition-colors duration-[var(--duration-short4)] ease-standard'

export function getPoolEntryPresentation({
  championName,
  teamName,
  role,
  prio,
  isLocked,
  lockedGameNumber,
  hasOpponentTag = false,
}: PoolEntryPresentationInput): PoolEntryPresentation {
  const removeLabel = `Remove ${championName} from ${teamName} ${role} ${prio}`
  const chipBase = hasOpponentTag ? BASE_TAGGED_CHIP_CLASSES : BASE_CHIP_CLASSES

  if (isLocked) {
    const lockedAccessibleLabel =
      lockedGameNumber !== undefined
        ? `Locked · Game ${lockedGameNumber}`
        : 'Locked'

    return {
      chipClasses: `${chipBase} bg-surface-container`,
      avatarClasses: `${BASE_AVATAR_CLASSES} grayscale opacity-60`,
      lockBadgeClasses: LOCK_BADGE_CLASSES,
      nameClasses: `${BASE_NAME_CLASSES} text-on-surface-variant line-through`,
      lockedAccessibleLabel,
      tooltip: `${championName} — ${lockedAccessibleLabel}`,
      removeLabel,
    }
  }

  return {
    chipClasses: `${chipBase} bg-surface-container-high`,
    avatarClasses: BASE_AVATAR_CLASSES,
    lockBadgeClasses: LOCK_BADGE_CLASSES,
    nameClasses: `${BASE_NAME_CLASSES} text-on-surface`,
    lockedAccessibleLabel: null,
    tooltip: championName,
    removeLabel,
  }
}
