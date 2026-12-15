import type { Series, Team } from '../engine/types'

export type SlotKind = 'pick' | 'ban'
export type SlotIndex = 0 | 1 | 2 | 3 | 4
export type DraftPhase = 'ban1' | 'pick1' | 'ban2' | 'pick2'

type DraftTurnActor = 'first' | 'second'

interface DraftTurnDefinition {
  phase: DraftPhase
  actor: DraftTurnActor
  kind: SlotKind
  index: SlotIndex
}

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
  firstPick: Team
  selectedSlot: DraftSlot | null
}

export type DraftAction =
  | { type: 'selectSlot'; slot: DraftSlot | null }
  | { type: 'setFirstPick'; team: Team }
  | { type: 'assignChampion'; championId: string }
  | { type: 'clearSlot'; slot: DraftSlot }
  | { type: 'resetDraft' }

export const DRAFT_TURN_DEFINITIONS = [
  { phase: 'ban1', actor: 'first', kind: 'ban', index: 0 },
  { phase: 'ban1', actor: 'second', kind: 'ban', index: 0 },
  { phase: 'ban1', actor: 'first', kind: 'ban', index: 1 },
  { phase: 'ban1', actor: 'second', kind: 'ban', index: 1 },
  { phase: 'ban1', actor: 'first', kind: 'ban', index: 2 },
  { phase: 'ban1', actor: 'second', kind: 'ban', index: 2 },
  { phase: 'pick1', actor: 'first', kind: 'pick', index: 0 },
  { phase: 'pick1', actor: 'second', kind: 'pick', index: 0 },
  { phase: 'pick1', actor: 'second', kind: 'pick', index: 1 },
  { phase: 'pick1', actor: 'first', kind: 'pick', index: 1 },
  { phase: 'pick1', actor: 'first', kind: 'pick', index: 2 },
  { phase: 'pick1', actor: 'second', kind: 'pick', index: 2 },
  { phase: 'ban2', actor: 'second', kind: 'ban', index: 3 },
  { phase: 'ban2', actor: 'first', kind: 'ban', index: 3 },
  { phase: 'ban2', actor: 'second', kind: 'ban', index: 4 },
  { phase: 'ban2', actor: 'first', kind: 'ban', index: 4 },
  { phase: 'pick2', actor: 'second', kind: 'pick', index: 3 },
  { phase: 'pick2', actor: 'first', kind: 'pick', index: 3 },
  { phase: 'pick2', actor: 'first', kind: 'pick', index: 4 },
  { phase: 'pick2', actor: 'second', kind: 'pick', index: 4 },
] as const satisfies readonly DraftTurnDefinition[]

export function getDraftSequence(firstPick: Team): DraftSlot[] {
  const secondPick = firstPick === 'team1' ? 'team2' : 'team1'

  return DRAFT_TURN_DEFINITIONS.map(({ actor, kind, index }) => ({
    team: actor === 'first' ? firstPick : secondPick,
    kind,
    index,
  }))
}

export function getTurnInfo(
  firstPick: Team,
  slot: DraftSlot,
): { turn: number; phase: DraftPhase } {
  const sequence = getDraftSequence(firstPick)
  const turnIndex = sequence.findIndex(
    (candidate) =>
      candidate.team === slot.team &&
      candidate.kind === slot.kind &&
      candidate.index === slot.index,
  )
  const definition = DRAFT_TURN_DEFINITIONS[turnIndex]

  if (definition === undefined) {
    throw new Error('Draft slot is not in the turn sequence')
  }

  return { turn: turnIndex + 1, phase: definition.phase }
}

// Game 1 defaults to team1 (seeding preference); later games default to the previous game's loser.
export function defaultFirstPick(series: Series, gameNumber: number): Team {
  if (gameNumber <= 1) {
    return 'team1'
  }

  const previousGame = series.games.find(
    (game) => game.gameNumber === gameNumber - 1,
  )
  if (previousGame === undefined) {
    return 'team1'
  }

  return previousGame.winner === 'team1' ? 'team2' : 'team1'
}

export function resolveFirstPick(
  saved: unknown,
  series: Series,
  gameNumber: number,
): Team {
  if (saved === 'team1' || saved === 'team2') {
    return saved
  }

  return defaultFirstPick(series, gameNumber)
}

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

function updateSlotGroup(
  state: DraftState,
  slot: DraftSlot,
  value: string | null,
): DraftState {
  if (slot.kind === 'pick') {
    const updatedGroup = setSlotValue(state.picks[slot.team], slot.index, value)
    return {
      ...state,
      picks: {
        ...state.picks,
        [slot.team]: updatedGroup,
      },
    }
  }

  const updatedGroup = setSlotValue(state.bans[slot.team], slot.index, value)
  return {
    ...state,
    bans: {
      ...state.bans,
      [slot.team]: updatedGroup,
    },
  }
}

function getSlotValue(state: DraftState, slot: DraftSlot): string | null {
  return slot.kind === 'pick'
    ? state.picks[slot.team][slot.index]
    : state.bans[slot.team][slot.index]
}

export function findFirstEmptySlot(state: DraftState): DraftSlot | null {
  const sequence = getDraftSequence(state.firstPick)

  for (const candidate of sequence) {
    if (getSlotValue(state, candidate) === null) {
      return candidate
    }
  }

  return null
}

function findNextEmptySlot(
  state: DraftState,
  afterSlot: DraftSlot,
): DraftSlot | null {
  const sequence = getDraftSequence(state.firstPick)
  const afterIndex = sequence.findIndex(
    (slot) =>
      slot.team === afterSlot.team &&
      slot.kind === afterSlot.kind &&
      slot.index === afterSlot.index,
  )

  if (afterIndex < 0) {
    throw new Error('Draft slot is not in the turn sequence')
  }

  for (let offset = 1; offset <= sequence.length; offset += 1) {
    const candidate = sequence[(afterIndex + offset) % sequence.length]
    if (candidate !== undefined && getSlotValue(state, candidate) === null) {
      return candidate
    }
  }

  return null
}

export function getFirstTurnSlot(firstPick: Team): DraftSlot {
  return { team: firstPick, kind: 'ban', index: 0 }
}

export function createInitialDraftState(firstPick: Team = 'team1'): DraftState {
  return {
    picks: {
      team1: createEmptyFiveSlots(),
      team2: createEmptyFiveSlots(),
    },
    bans: {
      team1: createEmptyFiveSlots(),
      team2: createEmptyFiveSlots(),
    },
    firstPick,
    selectedSlot: getFirstTurnSlot(firstPick),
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

export function hasAnyFilledSlot(state: DraftState): boolean {
  return getUsedChampionIds(state).size > 0
}

export function draftSlotsReducer(
  state: DraftState,
  action: DraftAction,
): DraftState {
  switch (action.type) {
    case 'selectSlot': {
      return {
        ...state,
        selectedSlot:
          action.slot !== null &&
          state.selectedSlot !== null &&
          action.slot.team === state.selectedSlot.team &&
          action.slot.kind === state.selectedSlot.kind &&
          action.slot.index === state.selectedSlot.index
            ? null
            : action.slot,
      }
    }

    case 'setFirstPick': {
      const previousFirstTurn = getFirstTurnSlot(state.firstPick)
      const isAtDefaultFirstTurn =
        !hasAnyFilledSlot(state) &&
        state.selectedSlot !== null &&
        state.selectedSlot.team === previousFirstTurn.team &&
        state.selectedSlot.kind === previousFirstTurn.kind &&
        state.selectedSlot.index === previousFirstTurn.index
      return {
        ...state,
        firstPick: action.team,
        ...(isAtDefaultFirstTurn
          ? { selectedSlot: getFirstTurnSlot(action.team) }
          : {}),
      }
    }

    case 'assignChampion': {
      if (getUsedChampionIds(state).has(action.championId)) {
        return state
      }

      const targetSlot = state.selectedSlot ?? findFirstEmptySlot(state)
      if (targetSlot === null) {
        return state
      }

      const nextState = updateSlotGroup(state, targetSlot, action.championId)

      return {
        ...nextState,
        selectedSlot: findNextEmptySlot(nextState, targetSlot),
      }
    }

    case 'clearSlot': {
      return updateSlotGroup(state, action.slot, null)
    }

    case 'resetDraft': {
      return createInitialDraftState(state.firstPick)
    }
  }
}
