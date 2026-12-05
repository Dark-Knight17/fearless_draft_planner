import type { Team } from '../engine/types'
import type { SlotKind } from './draftSlots'

export interface DraftSlotClassOptions {
  team: Team
  kind: SlotKind
  isFilled: boolean
  isSelected: boolean
}

const BASE_DRAFT_SLOT_CLASSES =
  'relative col-start-1 row-start-1 flex h-11 w-full min-w-12 cursor-pointer items-center justify-center gap-1 rounded-small p-1 text-center before:absolute before:top-1/2 before:inset-x-0 before:h-12 before:-translate-y-1/2 before:content-[""] state-layer focus-ring transition-[background-color,border-color,color] duration-[var(--duration-short4)] ease-standard medium:min-h-12 medium:h-12 medium:w-12 medium:min-w-0 medium:aspect-square expanded:min-h-touch-target expanded:w-full expanded:aspect-auto expanded:justify-start expanded:gap-2.5 expanded:p-0 expanded:text-left'

export function getDraftSlotClasses({
  team,
  kind,
  isFilled,
  isSelected,
}: DraftSlotClassOptions): string {
  if (isSelected) {
    const paddingClasses = isFilled
      ? 'p-1 expanded:pl-2.5 expanded:pr-11.5 expanded:py-1'
      : 'p-1 expanded:pl-2.5 expanded:pr-2.5 expanded:py-1'
    const teamClasses =
      team === 'team1'
        ? 'border-3 border-team1 bg-team1-container text-on-team1-container'
        : 'border-3 border-team2 bg-team2-container text-on-team2-container'

    return `${BASE_DRAFT_SLOT_CLASSES} ${paddingClasses} ${teamClasses}`
  }

  if (isFilled) {
    return `${BASE_DRAFT_SLOT_CLASSES} border border-outline-variant bg-surface-container-high p-0 expanded:pl-3 expanded:pr-12 expanded:py-1.5 text-on-surface`
  }

  const borderStyle =
    kind === 'ban' ? 'border border-dashed border-outline' : 'border border-outline'

  return `${BASE_DRAFT_SLOT_CLASSES} ${borderStyle} bg-surface-container-lowest p-1 expanded:pl-3 expanded:pr-3 expanded:py-1.5 text-on-surface-variant`
}
