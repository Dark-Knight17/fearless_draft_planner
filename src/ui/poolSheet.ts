import type { PoolCellCount, PrioLevel, Role } from './poolBoard'

export type PoolSheetInitialFocus = 'title' | 'search'

export function formatPoolSheetTitle(
  teamName: string,
  role: Role,
  prio: PrioLevel,
): string {
  return `${teamName} · ${role} · ${prio}`
}

export function formatPoolCountText(count: PoolCellCount): string | null {
  if (count.total <= 0) {
    return null
  }
  return `${count.left} of ${count.total} left`
}

export function getPoolSheetInitialFocus(
  isCoarsePointer: boolean,
): PoolSheetInitialFocus {
  return isCoarsePointer ? 'title' : 'search'
}

export function formatPoolAddedAnnouncement(
  championName: string,
  teamName: string,
  role: Role,
  prio: PrioLevel,
): string {
  return `Added ${championName} to ${teamName} ${role} ${prio}`
}

export function formatPoolRemovedAnnouncement(
  championName: string,
  teamName: string,
  role: Role,
  prio: PrioLevel,
): string {
  return `Removed ${championName} from ${teamName} ${role} ${prio}`
}

export function formatPoolAlreadyAddedAnnouncement(
  championName: string,
  teamName: string,
  role: Role,
  prio: PrioLevel,
): string {
  return `${championName} is already added to ${teamName}, ${role}, ${prio}`
}

export function getRoleTabAccessibleName(
  role: Role,
  noHighPrioLeft: boolean,
): string {
  return noHighPrioLeft ? `${role}, no High Prio left` : role
}

export function formatAddChampionsButtonLabel(
  teamName: string,
  role: Role,
  prio: PrioLevel,
): string {
  return `Add champions to ${teamName} ${role} ${prio}`
}

export function formatPoolCellAriaLabel(
  teamName: string,
  role: Role,
  prio: PrioLevel,
  count: PoolCellCount,
): string {
  const countText = formatPoolCountText(count)
  return countText === null
    ? `${teamName}, ${role}, ${prio}`
    : `${teamName}, ${role}, ${prio}, ${countText}`
}
