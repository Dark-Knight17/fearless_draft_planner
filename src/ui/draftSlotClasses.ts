import type { Team } from '../engine/types'
import type { SlotKind } from './draftSlots'

export const COMPACT_DRAFT_SLOT_SIZE_PX = 44
export const WIDE_DRAFT_SLOT_MAX_SIZE_PX = 56
export const EXPANDED_DRAFT_SLOT_MAX_SIZE_PX = 64
export const ONE_ROW_DRAFT_SLOT_MIN_SIZE_PX = 44
export const ONE_ROW_DRAFT_SLOT_MAX_SIZE_PX = 56
export const DRAFT_SLOT_GAP_PX = 4
export const DRAFT_SLOT_TARGET_MIN_PX = 48
export const DRAFT_SLOTS_PER_ROW = 5
export const ONE_ROW_SLOTS_PER_TEAM = 10
export const ONE_ROW_GROUP_DIVIDER_TOTAL_PX = 17
export const WIDE_LAYOUT_MIN_BREAKPOINT_PX = 1024

export interface DraftSlotClassOptions {
  team: Team
  kind: SlotKind
  isFilled: boolean
  isSelected: boolean
}

export interface WideBreakpointInput {
  minSlotSizePx: number
  slotGapPx: number
  groupDividerTotalPx: number
  tighterHalfPaddingPx: number
  outerPaddingPx: number
  scrollbarAllowancePx: number
}

export function getDraftSlotSizePx(
  availableRowWidth: number,
  isMediumUp: boolean,
  isExpandedUp = false,
): number {
  if (!isMediumUp) {
    return COMPACT_DRAFT_SLOT_SIZE_PX
  }

  const totalGap = DRAFT_SLOT_GAP_PX * (DRAFT_SLOTS_PER_ROW - 1)
  const slotWidth = Math.max(0, (availableRowWidth - totalGap) / DRAFT_SLOTS_PER_ROW)
  const maxSlotSize = isExpandedUp
    ? EXPANDED_DRAFT_SLOT_MAX_SIZE_PX
    : WIDE_DRAFT_SLOT_MAX_SIZE_PX
  return Math.min(maxSlotSize, slotWidth)
}

export function getOneRowDraftSlotSizePx(
  availableTeamWidth: number,
  groupDividerTotalPx = ONE_ROW_GROUP_DIVIDER_TOTAL_PX,
): number {
  const intraGroupGaps = DRAFT_SLOT_GAP_PX * (DRAFT_SLOTS_PER_ROW - 1) * 2
  const slotWidth = Math.max(
    0,
    (availableTeamWidth - intraGroupGaps - groupDividerTotalPx) /
      ONE_ROW_SLOTS_PER_TEAM,
  )
  return Math.min(ONE_ROW_DRAFT_SLOT_MAX_SIZE_PX, slotWidth)
}

export function computeWideBreakpointPx({
  minSlotSizePx,
  slotGapPx,
  groupDividerTotalPx,
  tighterHalfPaddingPx,
  outerPaddingPx,
  scrollbarAllowancePx,
}: WideBreakpointInput): number {
  const oneGroupWidth =
    DRAFT_SLOTS_PER_ROW * minSlotSizePx + (DRAFT_SLOTS_PER_ROW - 1) * slotGapPx
  const minTeamInnerWidth = oneGroupWidth * 2 + groupDividerTotalPx
  const minViewportWidth =
    (minTeamInnerWidth + tighterHalfPaddingPx) * 2 +
    outerPaddingPx +
    scrollbarAllowancePx
  const roundedUp = Math.ceil(minViewportWidth / 20) * 20
  return Math.max(WIDE_LAYOUT_MIN_BREAKPOINT_PX, roundedUp)
}

export interface DraftSlotPresentation {
  buttonClasses: string
  numberBadgeClasses: string
  imageClasses: string
  showBanOverlay: boolean
  banOverlayWrapperClasses: string | null
  banOverlayCircleClasses: string | null
  showEmptyBanIcon: boolean
  emptyBanIconClasses: string | null
}

const BASE_DRAFT_SLOT_CLASSES =
  'relative col-start-1 row-start-1 flex h-11 w-11 aspect-square min-w-0 cursor-pointer items-center justify-center gap-1 rounded-small text-center before:absolute before:top-1/2 before:left-1/2 before:h-12 before:w-12 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[""] state-layer focus-ring transition-[background-color,border-color,color] duration-[var(--duration-short4)] ease-standard medium:h-auto medium:w-full medium:max-w-[3.5rem] expanded:max-w-16 wide:max-w-[3.5rem]'

const FILLED_NUMBER_BADGE_CLASSES =
  'absolute top-1 left-1 z-10 rounded-extra-small bg-scrim/75 px-1 text-label-small tabular-nums text-on-surface'

const EMPTY_NUMBER_BADGE_BASE_CLASSES =
  'w-4 shrink-0 text-center text-label-medium tabular-nums'

const BASE_SLOT_IMAGE_CLASSES = 'h-full w-full rounded-small object-cover'

const FILLED_BAN_IMAGE_CLASSES = `${BASE_SLOT_IMAGE_CLASSES} grayscale opacity-70`

const BAN_OVERLAY_WRAPPER_CLASSES =
  'pointer-events-none absolute inset-0 flex items-center justify-center rounded-small'

const BAN_OVERLAY_CIRCLE_CLASSES =
  'inline-flex h-5 w-5 items-center justify-center rounded-full bg-scrim/75 text-on-surface expanded:h-6 expanded:w-6'

const EMPTY_BAN_ICON_CLASSES =
  'absolute right-1 bottom-1 opacity-40 medium:opacity-70'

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

export function getDraftSlotPresentation(
  options: DraftSlotClassOptions,
): DraftSlotPresentation {
  const { kind, isFilled, isSelected } = options
  const showBanOverlay = isFilled && kind === 'ban'
  const showEmptyBanIcon = !isFilled && kind === 'ban'

  return {
    buttonClasses: getDraftSlotClasses(options),
    numberBadgeClasses: isFilled
      ? FILLED_NUMBER_BADGE_CLASSES
      : isSelected
        ? EMPTY_NUMBER_BADGE_BASE_CLASSES
        : `${EMPTY_NUMBER_BADGE_BASE_CLASSES} text-on-surface-variant`,
    imageClasses: showBanOverlay
      ? FILLED_BAN_IMAGE_CLASSES
      : BASE_SLOT_IMAGE_CLASSES,
    showBanOverlay,
    banOverlayWrapperClasses: showBanOverlay
      ? BAN_OVERLAY_WRAPPER_CLASSES
      : null,
    banOverlayCircleClasses: showBanOverlay ? BAN_OVERLAY_CIRCLE_CLASSES : null,
    showEmptyBanIcon,
    emptyBanIconClasses: showEmptyBanIcon ? EMPTY_BAN_ICON_CLASSES : null,
  }
}
