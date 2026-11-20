import { describe, expect, it } from 'vitest'
import {
  createInitialDraftState,
  draftSlotsReducer,
  getUsedChampionIds,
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

  it('assigns a champion to the selected slot and auto-advances sequentially through the group', () => {
    let state = draftSlotsReducer(createInitialDraftState(), {
      type: 'selectSlot',
      slot: { team: 'team1', kind: 'pick', index: 0 },
    })

    state = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'champ-01',
    })
    expect(state.picks.team1).toEqual(['champ-01', null, null, null, null])
    expect(state.selectedSlot).toEqual({
      team: 'team1',
      kind: 'pick',
      index: 1,
    })

    state = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'champ-02',
    })
    expect(state.picks.team1).toEqual([
      'champ-01',
      'champ-02',
      null,
      null,
      null,
    ])
    expect(state.selectedSlot).toEqual({
      team: 'team1',
      kind: 'pick',
      index: 2,
    })
  })

  it('wraps auto-advance around to earlier empty slots in the same group and clears selection when full', () => {
    let state: DraftState = {
      picks: {
        team1: [null, 'champ-01', null, 'champ-02', null],
        team2: [null, null, null, null, null],
      },
      bans: {
        team1: [null, null, null, null, null],
        team2: [null, null, null, null, null],
      },
      selectedSlot: { team: 'team1', kind: 'pick', index: 4 },
    }

    state = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'champ-03',
    })
    expect(state.picks.team1).toEqual([
      null,
      'champ-01',
      null,
      'champ-02',
      'champ-03',
    ])
    expect(state.selectedSlot).toEqual({
      team: 'team1',
      kind: 'pick',
      index: 0,
    })

    state = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'champ-04',
    })
    expect(state.picks.team1).toEqual([
      'champ-04',
      'champ-01',
      null,
      'champ-02',
      'champ-03',
    ])
    expect(state.selectedSlot).toEqual({
      team: 'team1',
      kind: 'pick',
      index: 2,
    })

    state = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'champ-05',
    })
    expect(state.picks.team1).toEqual([
      'champ-04',
      'champ-01',
      'champ-05',
      'champ-02',
      'champ-03',
    ])
    expect(state.selectedSlot).toBeNull()
  })

  it('auto-advances within a team ban group independently of picks', () => {
    let state = draftSlotsReducer(createInitialDraftState(), {
      type: 'selectSlot',
      slot: { team: 'team2', kind: 'ban', index: 3 },
    })

    state = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'champ-01',
    })
    expect(state.bans.team2).toEqual([null, null, null, 'champ-01', null])
    expect(state.selectedSlot).toEqual({
      team: 'team2',
      kind: 'ban',
      index: 4,
    })

    state = draftSlotsReducer(state, {
      type: 'assignChampion',
      championId: 'champ-02',
    })
    expect(state.bans.team2).toEqual([
      null,
      null,
      null,
      'champ-01',
      'champ-02',
    ])
    expect(state.selectedSlot).toEqual({
      team: 'team2',
      kind: 'ban',
      index: 0,
    })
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
      selectedSlot: { team: 'team1', kind: 'pick', index: 0 },
    }

    const updated = draftSlotsReducer(initial, {
      type: 'assignChampion',
      championId: 'champ-06',
    })

    expect(updated.picks.team1).toEqual(['champ-06', 'champ-02', null, null, null])
    expect(updated.selectedSlot).toEqual({
      team: 'team1',
      kind: 'pick',
      index: 2,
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
