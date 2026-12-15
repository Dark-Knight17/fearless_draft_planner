import { formatTendencyDate } from '../data/teamTendencies'

export interface TeamLinkComboboxState {
  isOpen: boolean
  activeIndex: number
}

export interface TeamLinkComboboxKeyResult {
  state: TeamLinkComboboxState
  selectIndex: number | null
  preventDefault: boolean
  stopPropagation: boolean
}

export const INITIAL_TEAM_LINK_COMBOBOX_STATE: TeamLinkComboboxState = {
  isOpen: false,
  activeIndex: -1,
}

export function reduceTeamLinkComboboxKey(
  state: TeamLinkComboboxState,
  key: string,
  optionCount: number,
): TeamLinkComboboxKeyResult {
  if (key === 'ArrowDown') {
    if (optionCount <= 0) {
      return {
        state: { isOpen: true, activeIndex: -1 },
        selectIndex: null,
        preventDefault: true,
        stopPropagation: false,
      }
    }
    const nextIndex = !state.isOpen
      ? 0
      : (state.activeIndex + 1) % optionCount
    return {
      state: { isOpen: true, activeIndex: nextIndex },
      selectIndex: null,
      preventDefault: true,
      stopPropagation: false,
    }
  }

  if (key === 'ArrowUp') {
    if (optionCount <= 0) {
      return {
        state: { isOpen: true, activeIndex: -1 },
        selectIndex: null,
        preventDefault: true,
        stopPropagation: false,
      }
    }
    const nextIndex =
      !state.isOpen || state.activeIndex <= 0
        ? optionCount - 1
        : state.activeIndex - 1
    return {
      state: { isOpen: true, activeIndex: nextIndex },
      selectIndex: null,
      preventDefault: true,
      stopPropagation: false,
    }
  }

  if (key === 'Home' && state.isOpen && optionCount > 0) {
    return {
      state: { isOpen: true, activeIndex: 0 },
      selectIndex: null,
      preventDefault: true,
      stopPropagation: false,
    }
  }

  if (key === 'End' && state.isOpen && optionCount > 0) {
    return {
      state: { isOpen: true, activeIndex: optionCount - 1 },
      selectIndex: null,
      preventDefault: true,
      stopPropagation: false,
    }
  }

  if (key === 'Enter' && state.isOpen) {
    if (state.activeIndex >= 0 && state.activeIndex < optionCount) {
      return {
        state: { isOpen: false, activeIndex: -1 },
        selectIndex: state.activeIndex,
        preventDefault: true,
        stopPropagation: false,
      }
    }
    return {
      state,
      selectIndex: null,
      preventDefault: false,
      stopPropagation: false,
    }
  }

  if (key === 'Escape' && state.isOpen) {
    return {
      state: { isOpen: false, activeIndex: -1 },
      selectIndex: null,
      preventDefault: true,
      stopPropagation: true,
    }
  }

  return {
    state,
    selectIndex: null,
    preventDefault: false,
    stopPropagation: false,
  }
}

export function formatTeamOptionMeta(
  gameCount: number,
  lastPlayedMs: number,
): string {
  const gameWord = gameCount === 1 ? 'game' : 'games'
  return `${gameCount} ${gameWord} · Last played ${formatTendencyDate(lastPlayedMs)}`
}

export function resolveTeamNameAfterLink(
  currentName: string,
  defaultName: 'Team 1' | 'Team 2',
  linkedTeamName: string,
): string {
  const trimmedCurrent = currentName.trim()
  const trimmedLinked = linkedTeamName.trim()
  if (trimmedLinked.length === 0) {
    return currentName
  }
  if (
    trimmedCurrent.length === 0 ||
    trimmedCurrent.toLowerCase() === defaultName.toLowerCase() ||
    trimmedLinked.toLowerCase().includes(trimmedCurrent.toLowerCase())
  ) {
    return trimmedLinked
  }
  return currentName
}

export function getRenameToLinkedTeamSuggestion(
  currentName: string,
  linkedTeamName: string | null | undefined,
): string | null {
  if (linkedTeamName === null || linkedTeamName === undefined) {
    return null
  }
  const trimmedLinked = linkedTeamName.trim()
  if (trimmedLinked.length === 0) {
    return null
  }
  if (currentName.trim().toLowerCase() === trimmedLinked.toLowerCase()) {
    return null
  }
  return trimmedLinked
}
