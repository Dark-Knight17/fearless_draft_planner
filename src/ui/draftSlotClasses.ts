import type { Team } from '../engine/types'
import type { SlotKind } from './draftSlots'

export interface DraftSlotClassOptions {
  team: Team
  kind: SlotKind
  isFilled: boolean
  isSelected: boolean
}

const BASE_DRAFT_SLOT_CLASSES =
  'col-start-1 row-start-1 flex min-h-touch-target w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-small text-left state-layer focus-ring transition-[background-color,border-color,color] duration-[var(--duration-short4)] ease-standard'

export function getDraftSlotClasses({
  team,
  kind,
  isFilled,
  isSelected,
}: DraftSlotClassOptions): string {
  if (isSelected) {
    const paddingClasses = isFilled
      ? 'pl-2.5 pr-11.5 py-1'
      : 'pl-2.5 pr-2.5 py-1'
    const teamClasses =
      team === 'team1'
        ? 'border-3 border-team1 bg-team1-container text-on-team1-container'
        : 'border-3 border-team2 bg-team2-container text-on-team2-container'

    return `${BASE_DRAFT_SLOT_CLASSES} ${paddingClasses} ${teamClasses}`
  }

  if (isFilled) {
    return `${BASE_DRAFT_SLOT_CLASSES} border border-outline-variant bg-surface-container-high pl-3 pr-12 py-1.5 text-on-surface`
  }

  const borderStyle =
    kind === 'ban' ? 'border border-dashed border-outline' : 'border border-outline'

  return `${BASE_DRAFT_SLOT_CLASSES} ${borderStyle} bg-surface-container-lowest pl-3 pr-3 py-1.5 text-on-surface-variant`
}
