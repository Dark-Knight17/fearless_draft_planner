import type { Team } from '../engine/types'
import type { SlotKind } from './draftSlots'

export interface DraftSlotClassOptions {
  team: Team
  kind: SlotKind
  isFilled: boolean
  isSelected: boolean
}

const BASE_DRAFT_SLOT_CLASSES =
  'relative col-start-1 row-start-1 flex h-11 w-full min-w-12 cursor-pointer items-center justify-center gap-1 rounded-small text-center before:absolute before:top-1/2 before:inset-x-0 before:h-12 before:-translate-y-1/2 before:content-[""] state-layer focus-ring transition-[background-color,border-color,color] duration-[var(--duration-short4)] ease-standard medium:h-auto medium:min-h-12 medium:max-w-[4.5rem] medium:aspect-square medium:before:hidden'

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
