import { describe, expect, it } from 'vitest'
import type { Game, Series, Team } from '../engine/types'
import {
  DRAFT_TURN_DEFINITIONS,
  createInitialDraftState,
  defaultFirstPick,
  draftSlotsReducer,
  getDraftSequence,
  getTurnInfo,
  getUsedChampionIds,
  hasAnyFilledSlot,
  resolveFirstPick,
} from './draftSlots'
import type { DraftSlot, DraftState } from './draftSlots'

function makeRecordedGame(gameNumber: number, winner: Team): Game {
  return {
    gameNumber,
    picks: {
      team1: [
        `invented-g${gameNumber}-t1-1`,
        `invented-g${gameNumber}-t1-2`,
        `invented-g${gameNumber}-t1-3`,
        `invented-g${gameNumber}-t1-4`,
        `invented-g${gameNumber}-t1-5`,
      ],
      team2: [
        `invented-g${gameNumber}-t2-1`,
        `invented-g${gameNumber}-t2-2`,
        `invented-g${gameNumber}-t2-3`,
        `invented-g${gameNumber}-t2-4`,
        `invented-g${gameNumber}-t2-5`,
      ],
    },
    winner,
  }
}

function makeTestSeries(
  games: readonly Game[] = [],
  bestOf: Series['bestOf'] = 5,
): Series {
  return {
    bestOf,
    team1Name: 'Alderbrook Wolves',
    team2Name: 'Birchwood Falcons',
    games: [...games],
  }
}

describe('draftSlots', () => {
  it('initializes five empty picks and five empty bans per team with turn 1 (first-pick Ban 1) active', () => {
    const state = createInitialDraftState()

    expect(state).toEqual({
      picks: {
        team1: [null, null, null, null, null],
        team2: [null, null, null, null, null],
      },
      bans: {
        team1: [null, null, null, null, null],
        team2: [null, null, null, null, null],
      },
      firstPick: 'team1',
      selectedSlot: { team: 'team1', kind: 'ban', index: 0 },
    })
    expect(createInitialDraftState('team2').selectedSlot).toEqual({
      team: 'team2',
      kind: 'ban',
      index: 0,
    })
    expect(getUsedChampionIds(state)).toEqual(new Set())
  })

  it('selects and deselects pick and ban slots without mutating previous state', () => {
    const initial = createInitialDraftState()
    const slot: DraftSlot = { team: 'team2', kind: 'ban', index: 3 }

    const selected = draftSlotsReducer(initial, { type: 'selectSlot', slot })
    expect(selected.selectedSlot).toEqual(slot)
    expect(initial.selectedSlot).toEqual({
      team: 'team1',
      kind: 'ban',
      index: 0,
    })

    const toggledOff = draftSlotsReducer(selected, {
      type: 'selectSlot',
      slot,
    })
    expect(toggledOff.selectedSlot).toBeNull()

    const deselected = draftSlotsReducer(selected, {
      type: 'selectSlot',
      slot: null,
    })
    expect(deselected.selectedSlot).toBeNull()
    expect(selected.selectedSlot).toEqual(slot)
  })

  it('places into the first empty slot in draft-sequence order when no slot is selected on an empty board', () => {
    for (const firstPick of ['team1', 'team2'] as const) {
      const sequence = getDraftSequence(firstPick)
      const initial = createInitialDraftState(firstPick)

      const next = draftSlotsReducer(initial, {
        type: 'assignChampion',
        championId: `invented-champ-${firstPick}-01`,
      })

      const firstSlot = sequence[0]!
      expect(next.bans[firstSlot.team][firstSlot.index]).toBe(
        `invented-champ-${firstPick}-01`,
      )
      expect(next.selectedSlot).toEqual(sequence[1])
    }
  })

  it('places into the first empty slot in sequence order on a partly filled board when deselected', () => {
    const sequence = getDraftSequence('team1')
    let state = createInitialDraftState('team1')

    // Fill turn 1 (team1 ban 1, already active) and turn 3 (team1 ban 2), leaving turn 2 (team2 ban 1) empty.
    state = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'invented-champ-a',
    })
    state = draftSlotsReducer(state, {
      type: 'selectSlot',
      slot: sequence[2]!,
    })
    state = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'invented-champ-b',
    })
    state = draftSlotsReducer(state, { type: 'selectSlot', slot: null })

    const next = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'invented-champ-c',
    })

    expect(next.bans.team2[0]).toBe('invented-champ-c')
    expect(next.selectedSlot).toEqual(sequence[3])
  })

  it('ignores assignChampion when no slot is selected and all 20 slots are full', () => {
    const sequence = getDraftSequence('team1')
    let state = createInitialDraftState('team1')

    for (let turn = 0; turn < sequence.length; turn += 1) {
      state = draftSlotsReducer(state, {
        type: 'assignChampion',
        championId: `invented-champ-full-${turn + 1}`,
      })
    }

    expect(state.selectedSlot).toBeNull()
    expect(getUsedChampionIds(state).size).toBe(20)

    const afterExtra = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'invented-champ-overflow',
    })

    expect(afterExtra).toBe(state)
    expect(getUsedChampionIds(afterExtra).size).toBe(20)
  })

  it('prefers the explicitly selected slot over the first empty sequence slot', () => {
    const initial = createInitialDraftState('team1')
    const chosenSlot: DraftSlot = { team: 'team2', kind: 'pick', index: 4 }
    const selected = draftSlotsReducer(initial, {
      type: 'selectSlot',
      slot: chosenSlot,
    })

    const next = draftSlotsReducer(selected, {
      type: 'assignChampion',
      championId: 'invented-champ-explicit',
    })

    expect(next.picks.team2[4]).toBe('invented-champ-explicit')
    expect(next.bans.team1[0]).toBeNull()
    expect(next.selectedSlot).toEqual(getDraftSequence('team1')[0])
  })

  it('still rejects duplicate champions during implicit placement', () => {
    let state = createInitialDraftState('team1')
    state = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'invented-champ-dup',
    })
    state = draftSlotsReducer(state, { type: 'selectSlot', slot: null })

    const next = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'invented-champ-dup',
    })

    expect(next).toBe(state)
  })

  it('defines all twenty tournament turns in order for either first-pick team', () => {
    const team1FirstSequence: DraftSlot[] = [
      { team: 'team1', kind: 'ban', index: 0 },
      { team: 'team2', kind: 'ban', index: 0 },
      { team: 'team1', kind: 'ban', index: 1 },
      { team: 'team2', kind: 'ban', index: 1 },
      { team: 'team1', kind: 'ban', index: 2 },
      { team: 'team2', kind: 'ban', index: 2 },
      { team: 'team1', kind: 'pick', index: 0 },
      { team: 'team2', kind: 'pick', index: 0 },
      { team: 'team2', kind: 'pick', index: 1 },
      { team: 'team1', kind: 'pick', index: 1 },
      { team: 'team1', kind: 'pick', index: 2 },
      { team: 'team2', kind: 'pick', index: 2 },
      { team: 'team2', kind: 'ban', index: 3 },
      { team: 'team1', kind: 'ban', index: 3 },
      { team: 'team2', kind: 'ban', index: 4 },
      { team: 'team1', kind: 'ban', index: 4 },
      { team: 'team2', kind: 'pick', index: 3 },
      { team: 'team1', kind: 'pick', index: 3 },
      { team: 'team1', kind: 'pick', index: 4 },
      { team: 'team2', kind: 'pick', index: 4 },
    ]
    const team2FirstSequence = team1FirstSequence.map((slot) => ({
      ...slot,
      team: slot.team === 'team1' ? 'team2' : 'team1',
    }))

    expect(DRAFT_TURN_DEFINITIONS).toHaveLength(20)
    expect(getDraftSequence('team1')).toEqual(team1FirstSequence)
    expect(getDraftSequence('team2')).toEqual(team2FirstSequence)
  })

  it('has five picks and five bans per team and ten turns of each kind', () => {
    for (const firstPick of ['team1', 'team2'] as const) {
      const sequence = getDraftSequence(firstPick)

      for (const team of ['team1', 'team2'] as const) {
        expect(sequence.filter((slot) => slot.team === team && slot.kind === 'pick'))
          .toHaveLength(5)
        expect(sequence.filter((slot) => slot.team === team && slot.kind === 'ban'))
          .toHaveLength(5)
      }

      expect(sequence.filter((slot) => slot.kind === 'pick')).toHaveLength(10)
      expect(sequence.filter((slot) => slot.kind === 'ban')).toHaveLength(10)
    }
  })

  it('returns one-based turn numbers and the correct phase at each phase boundary', () => {
    const sequence = getDraftSequence('team1')

    expect(getTurnInfo('team1', sequence[0]!)).toEqual({ turn: 1, phase: 'ban1' })
    expect(getTurnInfo('team1', sequence[5]!)).toEqual({ turn: 6, phase: 'ban1' })
    expect(getTurnInfo('team1', sequence[6]!)).toEqual({ turn: 7, phase: 'pick1' })
    expect(getTurnInfo('team1', sequence[11]!)).toEqual({ turn: 12, phase: 'pick1' })
    expect(getTurnInfo('team1', sequence[12]!)).toEqual({ turn: 13, phase: 'ban2' })
    expect(getTurnInfo('team1', sequence[15]!)).toEqual({ turn: 16, phase: 'ban2' })
    expect(getTurnInfo('team1', sequence[16]!)).toEqual({ turn: 17, phase: 'pick2' })
    expect(getTurnInfo('team1', sequence[19]!)).toEqual({ turn: 20, phase: 'pick2' })
  })

  it('advances to the next empty slot in the sequence for either first-pick team', () => {
    for (const firstPick of ['team1', 'team2'] as const) {
      const sequence = getDraftSequence(firstPick)
      let state = createInitialDraftState(firstPick)
      expect(state.selectedSlot).toEqual(sequence[0])

      for (let turn = 0; turn < sequence.length; turn += 1) {
        state = draftSlotsReducer(state, {
          type: 'assignChampion',
          championId: `invented-champ-${firstPick}-${turn}`,
        })
        expect(state.selectedSlot).toEqual(sequence[turn + 1] ?? null)
      }

      expect(state.selectedSlot).toBeNull()
      expect(getUsedChampionIds(state).size).toBe(20)
    }
  })

  it('skips filled slots and wraps from the final sequence slot to the first empty slot', () => {
    const sequence = getDraftSequence('team1')
    const first = sequence[0]!
    const second = sequence[1]!
    const third = sequence[2]!
    const last = sequence[19]!
    let state = createInitialDraftState('team1')
    state = draftSlotsReducer(state, { type: 'selectSlot', slot: second })
    state = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'invented-champ-filled-ahead',
    })
    state = draftSlotsReducer(state, { type: 'selectSlot', slot: first })
    state = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'invented-champ-placement',
    })
    expect(state.selectedSlot).toEqual(third)

    let wrapState = draftSlotsReducer(createInitialDraftState('team1'), {
      type: 'selectSlot',
      slot: last,
    })
    wrapState = draftSlotsReducer(wrapState, {
      type: 'assignChampion',
      championId: 'invented-champ-wrap',
    })
    expect(wrapState.selectedSlot).toEqual(first)
  })

  it('changes only firstPick when the setFirstPick action is dispatched', () => {
    const initial: DraftState = {
      ...createInitialDraftState('team1'),
      picks: {
        team1: ['invented-pick', null, null, null, null],
        team2: [null, null, null, null, null],
      },
      selectedSlot: { team: 'team1', kind: 'pick', index: 0 },
    }

    const updated = draftSlotsReducer(initial, {
      type: 'setFirstPick',
      team: 'team2',
    })

    expect(updated.firstPick).toBe('team2')
    expect(updated.picks).toBe(initial.picks)
    expect(updated.bans).toBe(initial.bans)
    expect(updated.selectedSlot).toBe(initial.selectedSlot)
    expect(initial.firstPick).toBe('team1')
  })

  it('defaults Game 1 to team1', () => {
    const emptySeries = makeTestSeries([])
    expect(defaultFirstPick(emptySeries, 1)).toBe('team1')

    const withRecordedGame = makeTestSeries([makeRecordedGame(1, 'team2')])
    expect(defaultFirstPick(withRecordedGame, 1)).toBe('team1')
  })

  it('defaults to the same losing team when they lose twice in a row in a Bo5', () => {
    const team2LostTwice = makeTestSeries([
      makeRecordedGame(1, 'team1'),
      makeRecordedGame(2, 'team1'),
    ])
    expect(defaultFirstPick(team2LostTwice, 2)).toBe('team2')
    expect(defaultFirstPick(team2LostTwice, 3)).toBe('team2')

    const team1LostTwice = makeTestSeries([
      makeRecordedGame(1, 'team2'),
      makeRecordedGame(2, 'team2'),
    ])
    expect(defaultFirstPick(team1LostTwice, 2)).toBe('team1')
    expect(defaultFirstPick(team1LostTwice, 3)).toBe('team1')
  })

  it('follows alternating losers across games', () => {
    const alternatingSeries = makeTestSeries([
      makeRecordedGame(1, 'team1'),
      makeRecordedGame(2, 'team2'),
      makeRecordedGame(3, 'team1'),
      makeRecordedGame(4, 'team2'),
    ])
    expect(defaultFirstPick(alternatingSeries, 1)).toBe('team1')
    expect(defaultFirstPick(alternatingSeries, 2)).toBe('team2')
    expect(defaultFirstPick(alternatingSeries, 3)).toBe('team1')
    expect(defaultFirstPick(alternatingSeries, 4)).toBe('team2')
    expect(defaultFirstPick(alternatingSeries, 5)).toBe('team1')
  })

  it('defaults Game 4 after a fork at Game 3 to the loser of Game 3', () => {
    const forkedWithTeam2WinInGame3 = makeTestSeries([
      makeRecordedGame(1, 'team1'),
      makeRecordedGame(2, 'team1'),
      makeRecordedGame(3, 'team2'),
    ])
    expect(defaultFirstPick(forkedWithTeam2WinInGame3, 4)).toBe('team1')

    const forkedWithTeam1WinInGame3 = makeTestSeries([
      makeRecordedGame(1, 'team2'),
      makeRecordedGame(2, 'team2'),
      makeRecordedGame(3, 'team1'),
    ])
    expect(defaultFirstPick(forkedWithTeam1WinInGame3, 4)).toBe('team2')
  })

  it('falls back to team1 when the previous game is not recorded', () => {
    const emptySeries = makeTestSeries([])
    expect(defaultFirstPick(emptySeries, 2)).toBe('team1')
    expect(defaultFirstPick(emptySeries, 4)).toBe('team1')

    const missingGame2 = makeTestSeries([makeRecordedGame(1, 'team1')])
    expect(defaultFirstPick(missingGame2, 3)).toBe('team1')
  })

  it('prefers a valid saved firstPick and falls back to defaultFirstPick when missing or invalid', () => {
    const seriesAfterTwoTeam1Wins = makeTestSeries([
      makeRecordedGame(1, 'team1'),
      makeRecordedGame(2, 'team1'),
    ])

    expect(resolveFirstPick('team1', seriesAfterTwoTeam1Wins, 3)).toBe('team1')
    expect(resolveFirstPick('team2', seriesAfterTwoTeam1Wins, 1)).toBe('team2')
    expect(resolveFirstPick(undefined, seriesAfterTwoTeam1Wins, 3)).toBe(
      'team2',
    )
    expect(resolveFirstPick('invalid-team', seriesAfterTwoTeam1Wins, 3)).toBe(
      'team2',
    )
    expect(resolveFirstPick(undefined, makeTestSeries([]), 1)).toBe('team1')
    expect(resolveFirstPick('invalid-team', makeTestSeries([]), 1)).toBe(
      'team1',
    )
  })

  it('ignores assignChampion when the champion is already used in any pick or ban slot', () => {
    const baseState: DraftState = {
      picks: {
        team1: ['champ-01', null, null, null, null],
        team2: ['champ-02', null, null, null, null],
      },
      bans: {
        team1: ['champ-03', null, null, null, null],
        team2: ['champ-04', null, null, null, null],
      },
      firstPick: 'team1',
      selectedSlot: { team: 'team1', kind: 'pick', index: 1 },
    }

    for (const duplicateId of ['champ-01', 'champ-02', 'champ-03', 'champ-04']) {
      const next = draftSlotsReducer(baseState, {
        type: 'assignChampion',
        championId: duplicateId,
      })
      expect(next).toEqual(baseState)
    }
  })

  it('replaces an existing champion when a filled slot is re-selected and given an unused champion', () => {
    const initial: DraftState = {
      picks: {
        team1: ['champ-01', 'champ-02', null, null, null],
        team2: [null, null, null, null, null],
      },
      bans: {
        team1: [null, null, null, null, null],
        team2: [null, null, null, null, null],
      },
      firstPick: 'team1',
      selectedSlot: { team: 'team1', kind: 'pick', index: 0 },
    }

    const updated = draftSlotsReducer(initial, {
      type: 'assignChampion',
      championId: 'champ-06',
    })

    expect(updated.picks.team1).toEqual(['champ-06', 'champ-02', null, null, null])
    expect(updated.selectedSlot).toEqual({
      team: 'team2',
      kind: 'pick',
      index: 0,
    })
    expect(getUsedChampionIds(updated)).toEqual(new Set(['champ-06', 'champ-02']))
    expect(initial.picks.team1[0]).toBe('champ-01')
  })

  it('clears only the targeted slot without mutating prior state', () => {
    const populated: DraftState = {
      picks: {
        team1: ['champ-01', 'champ-02', null, null, null],
        team2: ['champ-03', null, null, null, null],
      },
      bans: {
        team1: [null, 'champ-04', null, null, null],
        team2: [null, null, 'champ-05', null, null],
      },
      firstPick: 'team1',
      selectedSlot: { team: 'team2', kind: 'pick', index: 1 },
    }

    const afterClearPick = draftSlotsReducer(populated, {
      type: 'clearSlot',
      slot: { team: 'team1', kind: 'pick', index: 0 },
    })

    expect(afterClearPick.picks.team1).toEqual([
      null,
      'champ-02',
      null,
      null,
      null,
    ])
    expect(afterClearPick.selectedSlot).toEqual({
      team: 'team2',
      kind: 'pick',
      index: 1,
    })
    expect(populated.picks.team1[0]).toBe('champ-01')

    const afterClearBan = draftSlotsReducer(afterClearPick, {
      type: 'clearSlot',
      slot: { team: 'team2', kind: 'ban', index: 2 },
    })

    expect(afterClearBan.bans.team2).toEqual([null, null, null, null, null])
    expect(afterClearPick.bans.team2[2]).toBe('champ-05')
  })

  it('returns the exact set of used champion ids across both teams picks and bans', () => {
    const state: DraftState = {
      picks: {
        team1: ['champ-01', null, 'champ-02', null, null],
        team2: [null, 'champ-03', null, null, 'champ-04'],
      },
      bans: {
        team1: ['champ-05', null, null, null, null],
        team2: [null, null, 'champ-06', null, 'champ-07'],
      },
      firstPick: 'team1',
      selectedSlot: null,
    }

    expect(getUsedChampionIds(state)).toEqual(
      new Set([
        'champ-01',
        'champ-02',
        'champ-03',
        'champ-04',
        'champ-05',
        'champ-06',
        'champ-07',
      ]),
    )
  })

  it('resets an empty draft while preserving firstPick and keeping turn 1 active', () => {
    const empty = createInitialDraftState('team2')
    const selected: DraftState = {
      ...empty,
      selectedSlot: { team: 'team1', kind: 'pick', index: 2 },
    }

    const reset = draftSlotsReducer(selected, { type: 'resetDraft' })

    expect(reset).toEqual(createInitialDraftState('team2'))
    expect(reset.firstPick).toBe('team2')
    expect(reset.selectedSlot).toEqual({
      team: 'team2',
      kind: 'ban',
      index: 0,
    })
    expect(hasAnyFilledSlot(reset)).toBe(false)
    expect(selected.selectedSlot).toEqual({
      team: 'team1',
      kind: 'pick',
      index: 2,
    })
  })

  it('resets a partly filled draft immutably while preserving firstPick and returning to turn 1', () => {
    const partlyFilled: DraftState = {
      picks: {
        team1: ['champ-01', null, 'champ-02', null, null],
        team2: ['champ-03', null, null, null, null],
      },
      bans: {
        team1: ['champ-04', null, null, null, null],
        team2: [null, 'champ-05', null, null, null],
      },
      firstPick: 'team2',
      selectedSlot: { team: 'team1', kind: 'pick', index: 1 },
    }

    expect(hasAnyFilledSlot(partlyFilled)).toBe(true)

    const reset = draftSlotsReducer(partlyFilled, { type: 'resetDraft' })

    expect(reset.picks.team1).toEqual([null, null, null, null, null])
    expect(reset.picks.team2).toEqual([null, null, null, null, null])
    expect(reset.bans.team1).toEqual([null, null, null, null, null])
    expect(reset.bans.team2).toEqual([null, null, null, null, null])
    expect(reset.firstPick).toBe('team2')
    expect(reset.selectedSlot).toEqual({
      team: 'team2',
      kind: 'ban',
      index: 0,
    })
    expect(hasAnyFilledSlot(reset)).toBe(false)

    // Prior state is not mutated
    expect(partlyFilled.picks.team1[0]).toBe('champ-01')
    expect(partlyFilled.bans.team2[1]).toBe('champ-05')
    expect(partlyFilled.selectedSlot).toEqual({
      team: 'team1',
      kind: 'pick',
      index: 1,
    })
    expect(reset.picks).not.toBe(partlyFilled.picks)
    expect(reset.bans).not.toBe(partlyFilled.bans)
  })

  it('resets a full 20-slot board with turn 1 active and targets turn 1 on next placement', () => {
    const full: DraftState = {
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
        team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
      },
      bans: {
        team1: ['champ-11', 'champ-12', 'champ-13', 'champ-14', 'champ-15'],
        team2: ['champ-16', 'champ-17', 'champ-18', 'champ-19', 'champ-20'],
      },
      firstPick: 'team1',
      selectedSlot: { team: 'team2', kind: 'pick', index: 4 },
    }

    expect(hasAnyFilledSlot(full)).toBe(true)

    const reset = draftSlotsReducer(full, { type: 'resetDraft' })

    expect(getUsedChampionIds(reset).size).toBe(0)
    expect(reset.firstPick).toBe('team1')
    expect(reset.selectedSlot).toEqual({
      team: 'team1',
      kind: 'ban',
      index: 0,
    })
    expect(full.picks.team1[0]).toBe('champ-01')
    expect(full.bans.team2[4]).toBe('champ-20')

    const nextAssigned = draftSlotsReducer(reset, {
      type: 'assignChampion',
      championId: 'champ-99',
    })
    expect(nextAssigned.bans.team1[0]).toBe('champ-99')
  })

  it('moves turn 1 selection when switching firstPick on an empty board', () => {
    const empty = createInitialDraftState('team1')
    const switched = draftSlotsReducer(empty, {
      type: 'setFirstPick',
      team: 'team2',
    })
    expect(switched.firstPick).toBe('team2')
    expect(switched.selectedSlot).toEqual({
      team: 'team2',
      kind: 'ban',
      index: 0,
    })
  })
})
