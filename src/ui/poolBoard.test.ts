import { describe, expect, it } from 'vitest'
import {
  PRIO_LEVELS,
  ROLES,
  createInitialPoolState,
  getHighPrioStatus,
  getPoolSummary,
  isSamePoolCell,
  poolBoardReducer,
} from './poolBoard'
import type { PoolCell, PoolState } from './poolBoard'

function freezePoolState(state: PoolState): PoolState {
  for (const team of ['team1', 'team2'] as const) {
    for (const role of ROLES) {
      for (const prio of PRIO_LEVELS) {
        Object.freeze(state.pools[team][role][prio])
      }
      Object.freeze(state.pools[team][role])
    }
    Object.freeze(state.pools[team])
  }
  Object.freeze(state.pools)
  if (state.selectedCell !== null) {
    Object.freeze(state.selectedCell)
  }
  return Object.freeze(state)
}

describe('poolBoard', () => {
  it('initializes empty 3x5 matrices for both teams with no selected cell', () => {
    const state = createInitialPoolState()

    expect(state.selectedCell).toBeNull()
    for (const team of ['team1', 'team2'] as const) {
      for (const role of ROLES) {
        for (const prio of PRIO_LEVELS) {
          expect(state.pools[team][role][prio]).toEqual([])
        }
      }
    }
  })

  it('selects and clears a cell and compares cells accurately', () => {
    const initial = freezePoolState(createInitialPoolState())
    const cell: PoolCell = { team: 'team1', role: 'Jungle', prio: 'High Prio' }

    const selected = poolBoardReducer(initial, { type: 'selectCell', cell })
    expect(selected.selectedCell).toEqual(cell)
    expect(isSamePoolCell(selected.selectedCell, cell)).toBe(true)
    expect(
      isSamePoolCell(selected.selectedCell, {
        team: 'team1',
        role: 'Mid',
        prio: 'High Prio',
      }),
    ).toBe(false)

    const cleared = poolBoardReducer(freezePoolState(selected), {
      type: 'selectCell',
      cell: null,
    })
    expect(cleared.selectedCell).toBeNull()
    expect(isSamePoolCell(cleared.selectedCell, cell)).toBe(false)
  })

  it('ignores addChampion when no cell is selected or champion is already in the selected cell', () => {
    const initial = freezePoolState(createInitialPoolState())
    const ignoredNoCell = poolBoardReducer(initial, {
      type: 'addChampion',
      championId: 'champ-01',
    })
    expect(ignoredNoCell).toBe(initial)

    const cell: PoolCell = { team: 'team1', role: 'Top', prio: 'High Prio' }
    const withCell = poolBoardReducer(initial, { type: 'selectCell', cell })
    const withChamp = freezePoolState(
      poolBoardReducer(withCell, {
        type: 'addChampion',
        championId: 'champ-01',
      }),
    )

    expect(withChamp.pools.team1.Top['High Prio']).toEqual(['champ-01'])
    expect(withChamp.selectedCell).toEqual(cell)

    const duplicateIgnored = poolBoardReducer(withChamp, {
      type: 'addChampion',
      championId: 'champ-01',
    })
    expect(duplicateIgnored).toBe(withChamp)
  })

  it('moves a champion across prio levels in the same team and role while keeping selectedCell', () => {
    let state = createInitialPoolState()
    const highCell: PoolCell = { team: 'team1', role: 'Mid', prio: 'High Prio' }
    const fearlessCell: PoolCell = {
      team: 'team1',
      role: 'Mid',
      prio: 'Fearless Prio',
    }

    state = poolBoardReducer(state, { type: 'selectCell', cell: highCell })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-01',
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-02',
    })

    state = freezePoolState(
      poolBoardReducer(state, { type: 'selectCell', cell: fearlessCell }),
    )
    const moved = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-01',
    })

    expect(moved.pools.team1.Mid['High Prio']).toEqual(['champ-02'])
    expect(moved.pools.team1.Mid['Semi Prio']).toEqual([])
    expect(moved.pools.team1.Mid['Fearless Prio']).toEqual(['champ-01'])
    expect(moved.selectedCell).toEqual(fearlessCell)
  })

  it('allows the same champion across multiple roles and across both teams independently', () => {
    let state = createInitialPoolState()

    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Top', prio: 'High Prio' },
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-flex',
    })

    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Mid', prio: 'Semi Prio' },
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-flex',
    })

    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team2', role: 'Top', prio: 'Fearless Prio' },
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-flex',
    })

    // Moving champ-flex within team1 Top should not affect team1 Mid or team2 Top
    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Top', prio: 'Semi Prio' },
    })
    state = poolBoardReducer(freezePoolState(state), {
      type: 'addChampion',
      championId: 'champ-flex',
    })

    expect(state.pools.team1.Top['High Prio']).toEqual([])
    expect(state.pools.team1.Top['Semi Prio']).toEqual(['champ-flex'])
    expect(state.pools.team1.Mid['Semi Prio']).toEqual(['champ-flex'])
    expect(state.pools.team2.Top['Fearless Prio']).toEqual(['champ-flex'])
  })

  it('removes a champion from a specific cell without mutating previous state', () => {
    let state = createInitialPoolState()
    const cell: PoolCell = { team: 'team2', role: 'Bot', prio: 'Semi Prio' }

    state = poolBoardReducer(state, { type: 'selectCell', cell })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-01',
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-02',
    })
    const frozenBeforeRemove = freezePoolState(state)

    const afterRemove = poolBoardReducer(frozenBeforeRemove, {
      type: 'removeChampion',
      cell,
      championId: 'champ-01',
    })

    expect(afterRemove.pools.team2.Bot['Semi Prio']).toEqual(['champ-02'])
    expect(frozenBeforeRemove.pools.team2.Bot['Semi Prio']).toEqual([
      'champ-01',
      'champ-02',
    ])

    const afterMissingRemove = poolBoardReducer(freezePoolState(afterRemove), {
      type: 'removeChampion',
      cell,
      championId: 'champ-99',
    })
    expect(afterMissingRemove).toBe(afterRemove)
  })

  it('computes total, left, and High Prio left per role excluding locked champions', () => {
    let state = createInitialPoolState()

    // team1 Jungle: 2 High Prio (both locked -> 0 left), 2 Semi Prio (1 locked -> 1 left)
    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Jungle', prio: 'High Prio' },
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-01',
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-02',
    })

    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Jungle', prio: 'Semi Prio' },
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-03',
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-04',
    })

    // team1 Support: 3 High Prio (1 locked -> 2 left), 1 Fearless Prio (0 locked -> 1 left)
    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Support', prio: 'High Prio' },
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-05',
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-06',
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-07',
    })

    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Support', prio: 'Fearless Prio' },
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-08',
    })

    const lockedIds = new Set(['champ-01', 'champ-02', 'champ-03', 'champ-06'])
    const summary = getPoolSummary(state.pools, 'team1', lockedIds)

    expect(summary.cells.Jungle['High Prio']).toEqual({ total: 2, left: 0 })
    expect(summary.cells.Jungle['Semi Prio']).toEqual({ total: 2, left: 1 })
    expect(summary.cells.Jungle['Fearless Prio']).toEqual({ total: 0, left: 0 })
    expect(summary.highPrioLeft.Jungle).toBe(0)
    expect(summary.highPrioStatus.Jungle).toBe('depleted')

    expect(summary.cells.Support['High Prio']).toEqual({ total: 3, left: 2 })
    expect(summary.cells.Support['Fearless Prio']).toEqual({
      total: 1,
      left: 1,
    })
    expect(summary.highPrioLeft.Support).toBe(2)
    expect(summary.highPrioStatus.Support).toBe('available')

    expect(summary.cells.Top['High Prio']).toEqual({ total: 0, left: 0 })
    expect(summary.highPrioLeft.Top).toBe(0)
    expect(summary.highPrioStatus.Top).toBe('not-set')

    expect(getHighPrioStatus({ total: 0, left: 0 })).toBe('not-set')
    expect(getHighPrioStatus({ total: 2, left: 0 })).toBe('depleted')
    expect(getHighPrioStatus({ total: 2, left: 1 })).toBe('available')
  })

  it('resets pool entries and selectedCell cleanly', () => {
    let state = createInitialPoolState()
    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Top', prio: 'High Prio' },
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'champ-01',
    })

    const reset = poolBoardReducer(freezePoolState(state), { type: 'reset' })
    expect(reset).toEqual(createInitialPoolState())
  })

  it('replaces the pools with finished pools and clears selectedCell without mutating its input', () => {
    let previous = createInitialPoolState()
    previous = poolBoardReducer(previous, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Top', prio: 'High Prio' },
    })
    previous = poolBoardReducer(previous, {
      type: 'addChampion',
      championId: 'champ-01',
    })

    let finished = createInitialPoolState()
    finished = poolBoardReducer(finished, {
      type: 'selectCell',
      cell: { team: 'team2', role: 'Mid', prio: 'Semi Prio' },
    })
    finished = poolBoardReducer(finished, {
      type: 'addChampion',
      championId: 'champ-02',
    })
    finished = poolBoardReducer(finished, {
      type: 'addChampion',
      championId: 'champ-03',
    })
    const frozenPrevious = freezePoolState(previous)
    const frozenFinished = freezePoolState(finished)

    const replaced = poolBoardReducer(frozenPrevious, {
      type: 'replacePools',
      pools: frozenFinished.pools,
    })

    expect(replaced.selectedCell).toBeNull()
    expect(replaced.pools).toEqual(finished.pools)
    expect(replaced.pools.team1.Top['High Prio']).toEqual([])
    expect(replaced.pools.team2.Mid['Semi Prio']).toEqual([
      'champ-02',
      'champ-03',
    ])
    expect(frozenPrevious.selectedCell).toEqual({
      team: 'team1',
      role: 'Top',
      prio: 'High Prio',
    })
    expect(frozenPrevious.pools.team1.Top['High Prio']).toEqual(['champ-01'])
    expect(frozenFinished.pools.team2.Mid['Semi Prio']).toEqual([
      'champ-02',
      'champ-03',
    ])
  })

  it('seeds initial state from restored pools with selectedCell null', () => {
    const base = createInitialPoolState()
    const restoredPools = {
      ...base.pools,
      team1: {
        ...base.pools.team1,
        Top: {
          ...base.pools.team1.Top,
          'High Prio': ['champ-01', 'champ-unknown'],
        },
      },
    }

    const seeded = createInitialPoolState(restoredPools)
    expect(seeded.selectedCell).toBeNull()
    expect(seeded.pools.team1.Top['High Prio']).toEqual([
      'champ-01',
      'champ-unknown',
    ])
  })

  it('excludes unknown champion ids from total, left, and highPrioLeft when knownChampionIds is provided', () => {
    const base = createInitialPoolState()
    const pools = {
      ...base.pools,
      team1: {
        ...base.pools.team1,
        Top: {
          'High Prio': ['champ-01', 'champ-unknown-1'],
          'Semi Prio': ['champ-02', 'champ-unknown-2'],
          'Fearless Prio': ['champ-unknown-3'],
        },
        Mid: {
          'High Prio': ['champ-unknown-4'],
          'Semi Prio': [],
          'Fearless Prio': [],
        },
      },
    }

    const knownChampionIds = new Set(['champ-01', 'champ-02', 'champ-03'])
    const lockedIds = new Set(['champ-02'])
    const summary = getPoolSummary(pools, 'team1', lockedIds, knownChampionIds)

    expect(summary.cells.Top['High Prio']).toEqual({ total: 1, left: 1 })
    expect(summary.cells.Top['Semi Prio']).toEqual({ total: 1, left: 0 })
    expect(summary.cells.Top['Fearless Prio']).toEqual({ total: 0, left: 0 })
    expect(summary.highPrioLeft.Top).toBe(1)

    expect(summary.cells.Mid['High Prio']).toEqual({ total: 0, left: 0 })
    expect(summary.highPrioLeft.Mid).toBe(0)
  })
})
