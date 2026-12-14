import {
  DEFAULT_TENDENCY_TOP_LIMIT,
  type TendencyRoleFilter,
} from '../data/teamTendencies'
import type { ChampionRole } from '../data/championRoles'

export const DEFAULT_VISIBLE_TENDENCY_ROWS = DEFAULT_TENDENCY_TOP_LIMIT
export const TENDENCY_PAGE_STEP = 20

export interface TendencyListSlice {
  visibleCount: number
  remainingCount: number
  canShowMore: boolean
  canCollapse: boolean
}

export function getTendencyListSlice(
  totalCount: number,
  visibleLimit: number,
): TendencyListSlice {
  const safeTotal = Math.max(0, totalCount)
  const clampedLimit = Math.max(DEFAULT_VISIBLE_TENDENCY_ROWS, visibleLimit)
  const visibleCount = Math.min(safeTotal, clampedLimit)
  const remainingCount = Math.max(0, safeTotal - visibleCount)

  return {
    visibleCount,
    remainingCount,
    canShowMore: remainingCount > 0,
    canCollapse: visibleCount > DEFAULT_VISIBLE_TENDENCY_ROWS,
  }
}

export function showMoreTendencyRows(
  currentLimit: number,
  totalCount: number,
): number {
  const safeTotal = Math.max(0, totalCount)
  const base = Math.max(DEFAULT_VISIBLE_TENDENCY_ROWS, currentLimit)
  return Math.min(safeTotal, base + TENDENCY_PAGE_STEP)
}

export function collapseTendencyRows(): number {
  return DEFAULT_VISIBLE_TENDENCY_ROWS
}

export function formatShowMoreLabel(remainingCount: number): string {
  const stepCount = Math.min(TENDENCY_PAGE_STEP, Math.max(0, remainingCount))
  return `Show ${stepCount} more`
}

export function shouldShowHorizontalFade(
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number,
): boolean {
  if (scrollWidth <= clientWidth + 1) {
    return false
  }
  return scrollLeft + clientWidth < scrollWidth - 1
}

export type InfoToggletipAction =
  | { type: 'toggle' }
  | { type: 'close' }
  | { type: 'keyDown'; key: string }
  | { type: 'outsidePointer' }

export interface InfoToggletipResult {
  open: boolean
  shouldRestoreFocus: boolean
}

export function reduceInfoToggletip(
  isOpen: boolean,
  action: InfoToggletipAction,
): InfoToggletipResult {
  switch (action.type) {
    case 'toggle':
      return { open: !isOpen, shouldRestoreFocus: false }
    case 'close':
      return { open: false, shouldRestoreFocus: false }
    case 'outsidePointer':
      return { open: false, shouldRestoreFocus: false }
    case 'keyDown':
      if (action.key === 'Escape' && isOpen) {
        return { open: false, shouldRestoreFocus: true }
      }
      if (action.key === 'Enter' || action.key === ' ') {
        return { open: !isOpen, shouldRestoreFocus: false }
      }
      return { open: isOpen, shouldRestoreFocus: false }
  }
}

export function formatRoleChipLabel(
  role: TendencyRoleFilter,
  counts: Readonly<Record<ChampionRole, number>>,
): string {
  if (role === 'All') {
    return 'All roles'
  }
  return `${role} ${counts[role]}`
}

export function formatRoleChipAriaLabel(
  role: TendencyRoleFilter,
  counts: Readonly<Record<ChampionRole, number>>,
): string | undefined {
  if (role === 'All') {
    return undefined
  }
  return `${role} ${counts[role]} available`
}
