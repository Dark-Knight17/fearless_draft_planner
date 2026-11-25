import { createSeries, recordGame } from '../engine/rules'
import type { Game, Series, Team } from '../engine/types'
import {
  PRIO_LEVELS,
  ROLES,
  createInitialPoolState,
  poolBoardReducer,
} from './poolBoard'
import type { PoolsByTeam, PrioLevel, Role } from './poolBoard'

export interface DemoScenario {
  series: Series
  pools: PoolsByTeam
}

const DEMO_GAMES: readonly Game[] = [
  {
    gameNumber: 1,
    picks: {
      team1: ['Garen', 'Amumu', 'Ahri', 'Jinx', 'Thresh'],
      team2: ['Darius', 'LeeSin', 'Orianna', 'Ashe', 'Leona'],
    },
    winner: 'team1',
  },
  {
    gameNumber: 2,
    picks: {
      team1: ['Nasus', 'Vi', 'Syndra', 'Sivir', 'Lulu'],
      team2: ['Sion', 'Elise', 'Lux', 'Tristana', 'Janna'],
    },
    winner: 'team2',
  },
]

type DemoTeamPool = Record<Role, Record<PrioLevel, readonly string[]>>

const DEMO_POOLS: Record<Team, DemoTeamPool> = {
  team1: {
    Top: {
      'High Prio': ['Garen'],
      'Semi Prio': ['Gnar', 'Ornn'],
      'Fearless Prio': ['Malphite'],
    },
    Jungle: {
      'High Prio': ['Viego', 'Hecarim'],
      'Semi Prio': ['Amumu'],
      'Fearless Prio': ['Zac'],
    },
    Mid: {
      'High Prio': ['Ahri', 'Viktor'],
      'Semi Prio': ['Orianna'],
      'Fearless Prio': ['Azir'],
    },
    Bot: {
      'High Prio': ['Jinx', 'Kaisa'],
      'Semi Prio': ['Caitlyn'],
      'Fearless Prio': ['Ezreal'],
    },
    Support: {
      'High Prio': ['Thresh', 'Nautilus'],
      'Semi Prio': ['Karma'],
      'Fearless Prio': ['Braum'],
    },
  },
  team2: {
    Top: {
      'High Prio': ['Darius', 'Camille'],
      'Semi Prio': ['Sion'],
      'Fearless Prio': ['Jax'],
    },
    Jungle: {
      'High Prio': ['LeeSin', 'Elise'],
      'Semi Prio': ['Sejuani'],
      'Fearless Prio': ['Kayn'],
    },
    Mid: {
      'High Prio': ['Orianna', 'Lux'],
      'Semi Prio': ['Syndra'],
      'Fearless Prio': ['Taliyah'],
    },
    Bot: {
      'High Prio': ['Ashe', 'Tristana'],
      'Semi Prio': ['Sivir'],
      'Fearless Prio': ['Varus'],
    },
    Support: {
      'High Prio': ['Leona', 'Janna'],
      'Semi Prio': ['Lulu'],
      'Fearless Prio': ['Alistar'],
    },
  },
}

function buildDemoSeries(): Series {
  let series = createSeries(5, 'Cinder Hawks', 'Glass Harbor')

  for (const game of DEMO_GAMES) {
    const result = recordGame(series, game)
    if (!result.ok) {
      throw new Error(
        `Demo scenario game ${game.gameNumber} was rejected by the engine: ${result.error.code}`,
      )
    }
    series = result.value
  }

  return series
}

function buildDemoPools(): PoolsByTeam {
  let state = createInitialPoolState()

  for (const team of ['team1', 'team2'] as const) {
    for (const role of ROLES) {
      for (const prio of PRIO_LEVELS) {
        state = poolBoardReducer(state, {
          type: 'selectCell',
          cell: { team, role, prio },
        })
        for (const championId of DEMO_POOLS[team][role][prio]) {
          state = poolBoardReducer(state, { type: 'addChampion', championId })
        }
      }
    }
  }

  return state.pools
}

export function buildDemoScenario(): DemoScenario {
  return {
    series: buildDemoSeries(),
    pools: buildDemoPools(),
  }
}
