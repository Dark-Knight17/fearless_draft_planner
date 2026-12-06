import type { Team } from '../engine/types'
import type { SlotKind } from './draftSlots'

export const COMPACT_DRAFT_SLOT_SIZE_PX = 44
export const WIDE_DRAFT_SLOT_MAX_SIZE_PX = 56
export const DRAFT_SLOT_GAP_PX = 4
export const DRAFT_SLOT_TARGET_MIN_PX = 48
export const DRAFT_SLOTS_PER_ROW = 5

export interface DraftSlotClassOptions {
  team: Team
  kind: SlotKind
  isFilled: boolean
  isSelected: boolean
}

export function getDraftSlotSizePx(
  availableRowWidth: number,
  isMediumUp: boolean,
): number {
  if (!isMediumUp) {
    return COMPACT_DRAFT_SLOT_SIZE_PX
  }

  const totalGap = DRAFT_SLOT_GAP_PX * (DRAFT_SLOTS_PER_ROW - 1)
  const slotWidth = Math.max(0, (availableRowWidth - totalGap) / DRAFT_SLOTS_PER_ROW)
  return Math.min(WIDE_DRAFT_SLOT_MAX_SIZE_PX, slotWidth)
}

const BASE_DRAFT_SLOT_CLASSES =
  'relative col-start-1 row-start-1 flex h-11 w-11 aspect-square min-w-0 cursor-pointer items-center justify-center gap-1 rounded-small text-center before:absolute before:top-1/2 before:left-1/2 before:h-12 before:w-12 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[""] state-layer focus-ring transition-[background-color,border-color,color] duration-[var(--duration-short4)] ease-standard medium:h-auto medium:w-full medium:max-w-[3.5rem]'

export function getDraftSlotClasses({
  team,
  kind,
  isFilled,
  isSelected,
}: DraftSlotClassOptions): string {
  if (isSelected) {
    const teamClasses =
      team === 'team1'
        ? 'border-3 border-team1 bg-team1-container text-on-team1-container'
        : 'border-3 border-team2 bg-team2-container text-on-team2-container'

    return `${BASE_DRAFT_SLOT_CLASSES} p-1 ${teamClasses}`
  }

  if (isFilled) {
    return `${BASE_DRAFT_SLOT_CLASSES} border border-outline-variant bg-surface-container-high p-0 text-on-surface`
  }

  const borderStyle =
    kind === 'ban'
      ? 'border border-dashed border-outline'
      : 'border border-outline'

  return `${BASE_DRAFT_SLOT_CLASSES} ${borderStyle} bg-surface-container-lowest p-1 text-on-surface-variant`
}
