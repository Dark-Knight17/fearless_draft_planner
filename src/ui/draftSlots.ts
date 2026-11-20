import type { Team } from '../engine/types'

export type SlotKind = 'pick' | 'ban'
export type SlotIndex = 0 | 1 | 2 | 3 | 4

export interface DraftSlot {
  team: Team
  kind: SlotKind
  index: SlotIndex
}

export type FiveSlots = readonly [
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
]

export interface DraftState {
  picks: Record<Team, FiveSlots>
  bans: Record<Team, FiveSlots>
  selectedSlot: DraftSlot | null
}

export type DraftAction =
  | { type: 'selectSlot'; slot: DraftSlot | null }
  | { type: 'assignChampion'; championId: string }
  | { type: 'clearSlot'; slot: DraftSlot }

const SLOT_INDICES: readonly SlotIndex[] = [0, 1, 2, 3, 4]

function createEmptyFiveSlots(): FiveSlots {
  return [null, null, null, null, null]
}

function setSlotValue(
  slots: FiveSlots,
  index: SlotIndex,
  value: string | null,
): FiveSlots {
  return [
    index === 0 ? value : slots[0],
    index === 1 ? value : slots[1],
    index === 2 ? value : slots[2],
    index === 3 ? value : slots[3],
    index === 4 ? value : slots[4],
  ]
}

function findNextEmptySlotIndex(
  slots: FiveSlots,
  afterIndex: SlotIndex,
): SlotIndex | null {
  for (let offset = 1; offset <= 5; offset += 1) {
    const candidate = SLOT_INDICES[(afterIndex + offset) % 5]
    if (candidate !== undefined && slots[candidate] === null) {
      return candidate
    }
  }

  return null
}

function updateSlotGroup(
  state: DraftState,
  slot: DraftSlot,
  value: string | null,
): { nextState: DraftState; updatedGroup: FiveSlots } {
  if (slot.kind === 'pick') {
    const updatedGroup = setSlotValue(state.picks[slot.team], slot.index, value)
    return {
      nextState: {
        ...state,
        picks: {
          ...state.picks,
          [slot.team]: updatedGroup,
        },
      },
      updatedGroup,
    }
  }

  const updatedGroup = setSlotValue(state.bans[slot.team], slot.index, value)
  return {
    nextState: {
      ...state,
      bans: {
        ...state.bans,
        [slot.team]: updatedGroup,
      },
    },
    updatedGroup,
  }
}

export function createInitialDraftState(): DraftState {
  return {
    picks: {
      team1: createEmptyFiveSlots(),
      team2: createEmptyFiveSlots(),
    },
    bans: {
      team1: createEmptyFiveSlots(),
      team2: createEmptyFiveSlots(),
    },
    selectedSlot: null,
  }
}

export function getUsedChampionIds(state: DraftState): Set<string> {
  const used = new Set<string>()

  for (const group of [
    state.picks.team1,
    state.picks.team2,
    state.bans.team1,
    state.bans.team2,
  ]) {
    for (const championId of group) {
      if (championId !== null) {
        used.add(championId)
      }
    }
  }

  return used
}

export function draftSlotsReducer(
  state: DraftState,
  action: DraftAction,
): DraftState {
  switch (action.type) {
    case 'selectSlot':
      return {
        ...state,
        selectedSlot: action.slot,
      }

    case 'assignChampion': {
      if (state.selectedSlot === null) {
        return state
      }

      if (getUsedChampionIds(state).has(action.championId)) {
        return state
      }

      const { selectedSlot } = state
      const { nextState, updatedGroup } = updateSlotGroup(
        state,
        selectedSlot,
        action.championId,
      )
      const nextEmptyIndex = findNextEmptySlotIndex(
        updatedGroup,
        selectedSlot.index,
      )

      return {
        ...nextState,
        selectedSlot:
          nextEmptyIndex === null
            ? null
            : {
                team: selectedSlot.team,
                kind: selectedSlot.kind,
                index: nextEmptyIndex,
              },
      }
    }

    case 'clearSlot': {
      const { nextState } = updateSlotGroup(state, action.slot, null)
      return nextState
    }
  }
}
