import type { Team } from '../engine/types'
import { findFirstEmptySlot } from './draftSlots'
import type { DraftState, FiveSlots, SlotIndex, SlotKind } from './draftSlots'

export type BoardMode = 'expanded' | 'collapsed'

export type ScrollDirection = 'up' | 'down'

export interface BoardModeState {
  mode: BoardMode
  userExpanded: boolean
  searchFocused: boolean
}

export type BoardModeEvent =
  | { type: 'scrolled'; distanceBelowTop: number; direction: ScrollDirection }
  | { type: 'searchFocusChanged'; focused: boolean; isTouch?: boolean }
  | { type: 'toggled' }
  | { type: 'reachedTop' }
  | { type: 'stickyChanged'; isSticky: boolean }

export const BOARD_COLLAPSE_THRESHOLD_PX = 120
export const BOARD_EXPAND_THRESHOLD_PX = 40

export const INITIAL_BOARD_MODE_STATE: BoardModeState = {
  mode: 'expanded',
  userExpanded: false,
  searchFocused: false,
}

function expandedCleared(state: BoardModeState): BoardModeState {
  return state.mode === 'expanded' && !state.userExpanded
    ? state
    : { ...state, mode: 'expanded', userExpanded: false }
}

function collapsedCleared(state: BoardModeState): BoardModeState {
  return state.mode === 'collapsed' && !state.userExpanded
    ? state
    : { ...state, mode: 'collapsed', userExpanded: false }
}

export function boardModeReducer(
  state: BoardModeState,
  event: BoardModeEvent,
  isSticky = true,
): BoardModeState {
  if (event.type === 'stickyChanged') {
    return event.isSticky ? state : expandedCleared(state)
  }

  if (!isSticky) {
    if (event.type === 'searchFocusChanged') {
      const next = expandedCleared(state)
      return next.searchFocused === event.focused
        ? next
        : { ...next, searchFocused: event.focused }
    }
    return expandedCleared(state)
  }

  switch (event.type) {
    case 'searchFocusChanged': {
      if (event.focused) {
        if (event.isTouch) {
          return state.mode === 'collapsed' &&
            !state.userExpanded &&
            state.searchFocused
            ? state
            : { mode: 'collapsed', userExpanded: false, searchFocused: true }
        }
        return state.searchFocused ? state : { ...state, searchFocused: true }
      }
      return !state.searchFocused ? state : { ...state, searchFocused: false }
    }

    case 'reachedTop':
      return state.searchFocused ? state : expandedCleared(state)

    case 'scrolled': {
      if (state.searchFocused) {
        return state
      }

      if (
        event.direction === 'down' &&
        event.distanceBelowTop > BOARD_COLLAPSE_THRESHOLD_PX &&
        !state.userExpanded
      ) {
        return collapsedCleared(state)
      }

      if (
        event.direction === 'up' &&
        event.distanceBelowTop <= BOARD_EXPAND_THRESHOLD_PX
      ) {
        return expandedCleared(state)
      }

      return state
    }

    case 'toggled':
      return state.mode === 'collapsed'
        ? { ...state, mode: 'expanded', userExpanded: true }
        : { ...state, mode: 'collapsed', userExpanded: false }
  }
}

export type CompactStripSummary =
  | {
      complete: true
      label: 'Draft complete'
    }
  | {
      complete: false
      team: Team
      teamName: string
      kind: SlotKind
      slotIndex: SlotIndex
      targetLabel: string
      groupSlots: FiveSlots
    }

export function getCompactStripSummary(
  draftState: DraftState,
  teamNames: Record<Team, string>,
): CompactStripSummary {
  const activeSlot = draftState.selectedSlot ?? findFirstEmptySlot(draftState)
  if (activeSlot === null) {
    return { complete: true, label: 'Draft complete' }
  }

  const slotNumber = activeSlot.index + 1
  const targetLabel =
    activeSlot.kind === 'pick' ? `Pick ${slotNumber}` : `Ban ${slotNumber}`
  const groupSlots =
    activeSlot.kind === 'pick'
      ? draftState.picks[activeSlot.team]
      : draftState.bans[activeSlot.team]

  return {
    complete: false,
    team: activeSlot.team,
    teamName: teamNames[activeSlot.team],
    kind: activeSlot.kind,
    slotIndex: activeSlot.index,
    targetLabel,
    groupSlots,
  }
}

export const BOARD_COLLAPSED_ANNOUNCEMENT =
  'Board collapsed. Expand the board to edit slots.'
export const BOARD_EXPANDED_ANNOUNCEMENT = 'Board expanded.'

export function formatBoardModeAnnouncement(
  previousMode: BoardMode,
  nextMode: BoardMode,
): string | null {
  if (previousMode === nextMode) {
    return null
  }
  return nextMode === 'collapsed'
    ? BOARD_COLLAPSED_ANNOUNCEMENT
    : BOARD_EXPANDED_ANNOUNCEMENT
}
