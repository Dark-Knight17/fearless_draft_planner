import { describe, expect, it } from 'vitest'
import {
  DRAFT_TURN_DEFINITIONS,
  createInitialDraftState,
  defaultFirstPick,
  draftSlotsReducer,
  getDraftSequence,
  getTurnInfo,
  getUsedChampionIds,
  resolveFirstPick,
} from './draftSlots'
import type { DraftSlot, DraftState } from './draftSlots'

describe('draftSlots', () => {
  it('initializes five empty picks and five empty bans per team with no selected slot', () => {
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
      selectedSlot: null,
    })
    expect(getUsedChampionIds(state)).toEqual(new Set())
  })

  it('selects and deselects pick and ban slots without mutating previous state', () => {
    const initial = createInitialDraftState()
    const slot: DraftSlot = { team: 'team2', kind: 'ban', index: 3 }

    const selected = draftSlotsReducer(initial, { type: 'selectSlot', slot })
    expect(selected.selectedSlot).toEqual(slot)
    expect(initial.selectedSlot).toBeNull()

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

  it('ignores assignChampion when no slot is selected', () => {
    const initial = createInitialDraftState()

    const next = draftSlotsReducer(initial, {
      type: 'assignChampion',
      championId: 'champ-01',
    })

    expect(next).toEqual(initial)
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
      let state = draftSlotsReducer(createInitialDraftState(firstPick), {
        type: 'selectSlot',
        slot: sequence[0]!,
      })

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

  it('defaults the first pick by game number and resolves missing or invalid saved values', () => {
    expect(defaultFirstPick(1)).toBe('team1')
    expect(defaultFirstPick(3)).toBe('team1')
    expect(defaultFirstPick(2)).toBe('team2')
    expect(defaultFirstPick(4)).toBe('team2')

    expect(resolveFirstPick('team2', 1)).toBe('team2')
    expect(resolveFirstPick('team1', 2)).toBe('team1')
    expect(resolveFirstPick(undefined, 1)).toBe('team1')
    expect(resolveFirstPick(undefined, 2)).toBe('team2')
    expect(resolveFirstPick('invalid-team', 1)).toBe('team1')
    expect(resolveFirstPick('invalid-team', 2)).toBe('team2')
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
})
