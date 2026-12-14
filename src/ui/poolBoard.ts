import type { Team } from '../engine/types'

export const ROLES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support'] as const
export type Role = (typeof ROLES)[number]

export const PRIO_LEVELS = ['High Prio', 'Semi Prio', 'Fearless Prio'] as const
export type PrioLevel = (typeof PRIO_LEVELS)[number]

export interface PoolCell {
  team: Team
  role: Role
  prio: PrioLevel
}

export type RolePool = Record<PrioLevel, readonly string[]>
export type TeamPool = Record<Role, RolePool>
export type PoolsByTeam = Record<Team, TeamPool>

export interface PoolState {
  pools: PoolsByTeam
  selectedCell: PoolCell | null
}

export type PoolAction =
  | { type: 'selectCell'; cell: PoolCell | null }
  | { type: 'addChampion'; championId: string }
  | { type: 'removeChampion'; cell: PoolCell; championId: string }
  | { type: 'reset' }
  | { type: 'replacePools'; pools: PoolsByTeam }

export interface PoolCellCount {
  total: number
  left: number
}

export type HighPrioStatus = 'not-set' | 'depleted' | 'available'

export interface PoolSummary {
  cells: Record<Role, Record<PrioLevel, PoolCellCount>>
  highPrioLeft: Record<Role, number>
  highPrioStatus: Record<Role, HighPrioStatus>
}

export function getHighPrioStatus(count: PoolCellCount): HighPrioStatus {
  if (count.total <= 0) {
    return 'not-set'
  }
  if (count.left <= 0) {
    return 'depleted'
  }
  return 'available'
}

function createEmptyRolePool(): RolePool {
  return {
    'High Prio': [],
    'Semi Prio': [],
    'Fearless Prio': [],
  }
}

function createEmptyTeamPool(): TeamPool {
  return {
    Top: createEmptyRolePool(),
    Jungle: createEmptyRolePool(),
    Mid: createEmptyRolePool(),
    Bot: createEmptyRolePool(),
    Support: createEmptyRolePool(),
  }
}

export function createInitialPoolState(pools?: PoolsByTeam): PoolState {
  return {
    pools: pools ?? {
      team1: createEmptyTeamPool(),
      team2: createEmptyTeamPool(),
    },
    selectedCell: null,
  }
}

export function isSamePoolCell(a: PoolCell | null, b: PoolCell): boolean {
  return (
    a !== null && a.team === b.team && a.role === b.role && a.prio === b.prio
  )
}

export function poolBoardReducer(
  state: PoolState,
  action: PoolAction,
): PoolState {
  switch (action.type) {
    case 'selectCell': {
      if (action.cell === null) {
        return state.selectedCell === null
          ? state
          : { ...state, selectedCell: null }
      }

      if (isSamePoolCell(state.selectedCell, action.cell)) {
        return state
      }

      return {
        ...state,
        selectedCell: {
          team: action.cell.team,
          role: action.cell.role,
          prio: action.cell.prio,
        },
      }
    }

    case 'addChampion': {
      if (state.selectedCell === null) {
        return state
      }

      const { team, role, prio } = state.selectedCell
      const currentRolePool = state.pools[team][role]
      if (currentRolePool[prio].includes(action.championId)) {
        return state
      }

      const nextRolePool: RolePool = {
        'High Prio': updateRolePrioList(
          currentRolePool['High Prio'],
          'High Prio',
          prio,
          action.championId,
        ),
        'Semi Prio': updateRolePrioList(
          currentRolePool['Semi Prio'],
          'Semi Prio',
          prio,
          action.championId,
        ),
        'Fearless Prio': updateRolePrioList(
          currentRolePool['Fearless Prio'],
          'Fearless Prio',
          prio,
          action.championId,
        ),
      }

      return {
        ...state,
        pools: {
          ...state.pools,
          [team]: {
            ...state.pools[team],
            [role]: nextRolePool,
          },
        },
      }
    }

    case 'removeChampion': {
      const { team, role, prio } = action.cell
      const currentList = state.pools[team][role][prio]
      if (!currentList.includes(action.championId)) {
        return state
      }

      const nextList = currentList.filter((id) => id !== action.championId)
      return {
        ...state,
        pools: {
          ...state.pools,
          [team]: {
            ...state.pools[team],
            [role]: {
              ...state.pools[team][role],
              [prio]: nextList,
            },
          },
        },
      }
    }

    case 'reset':
      return createInitialPoolState()

    case 'replacePools':
      return { pools: action.pools, selectedCell: null }

    default: {
      const exhaustiveCheck: never = action
      return exhaustiveCheck
    }
  }
}

function updateRolePrioList(
  currentList: readonly string[],
  level: PrioLevel,
  targetPrio: PrioLevel,
  championId: string,
): readonly string[] {
  if (level === targetPrio) {
    return [...currentList, championId]
  }

  return currentList.includes(championId)
    ? currentList.filter((id) => id !== championId)
    : currentList
}

function summarizeCell(
  championIds: readonly string[],
  lockedIds: ReadonlySet<string>,
  knownChampionIds?: ReadonlySet<string>,
): PoolCellCount {
  let total = 0
  let left = 0
  for (const championId of championIds) {
    if (knownChampionIds !== undefined && !knownChampionIds.has(championId)) {
      continue
    }

    total += 1
    if (!lockedIds.has(championId)) {
      left += 1
    }
  }

  return {
    total,
    left,
  }
}

function summarizeRole(
  rolePool: RolePool,
  lockedIds: ReadonlySet<string>,
  knownChampionIds?: ReadonlySet<string>,
): Record<PrioLevel, PoolCellCount> {
  return {
    'High Prio': summarizeCell(
      rolePool['High Prio'],
      lockedIds,
      knownChampionIds,
    ),
    'Semi Prio': summarizeCell(
      rolePool['Semi Prio'],
      lockedIds,
      knownChampionIds,
    ),
    'Fearless Prio': summarizeCell(
      rolePool['Fearless Prio'],
      lockedIds,
      knownChampionIds,
    ),
  }
}

export function getPoolSummary(
  pools: PoolsByTeam,
  team: Team,
  lockedIds: ReadonlySet<string>,
  knownChampionIds?: ReadonlySet<string>,
): PoolSummary {
  const teamPool = pools[team]
  const cells: Record<Role, Record<PrioLevel, PoolCellCount>> = {
    Top: summarizeRole(teamPool.Top, lockedIds, knownChampionIds),
    Jungle: summarizeRole(teamPool.Jungle, lockedIds, knownChampionIds),
    Mid: summarizeRole(teamPool.Mid, lockedIds, knownChampionIds),
    Bot: summarizeRole(teamPool.Bot, lockedIds, knownChampionIds),
    Support: summarizeRole(teamPool.Support, lockedIds, knownChampionIds),
  }

  return {
    cells,
    highPrioLeft: {
      Top: cells.Top['High Prio'].left,
      Jungle: cells.Jungle['High Prio'].left,
      Mid: cells.Mid['High Prio'].left,
      Bot: cells.Bot['High Prio'].left,
      Support: cells.Support['High Prio'].left,
    },
    highPrioStatus: {
      Top: getHighPrioStatus(cells.Top['High Prio']),
      Jungle: getHighPrioStatus(cells.Jungle['High Prio']),
      Mid: getHighPrioStatus(cells.Mid['High Prio']),
      Bot: getHighPrioStatus(cells.Bot['High Prio']),
      Support: getHighPrioStatus(cells.Support['High Prio']),
    },
  }
}
