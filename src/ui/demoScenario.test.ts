import { describe, expect, it } from 'vitest'
import { getLockedChampions, getWins, isSeriesOver } from '../engine/rules'
import { buildDemoScenario } from './demoScenario'
import { defaultFirstPick } from './draftSlots'
import { PRIO_LEVELS, ROLES, getPoolSummary } from './poolBoard'

const TEAMS = ['team1', 'team2'] as const

describe('buildDemoScenario', () => {
  it('builds a Bo5 between the invented teams at 1-1 after two games', () => {
    const { series } = buildDemoScenario()

    expect(series.bestOf).toBe(5)
    expect(series.team1Name).toBe('Cinder Hawks')
    expect(series.team2Name).toBe('Glass Harbor')
    expect(series.games).toHaveLength(2)
    expect(series.games.map((game) => game.winner)).toEqual(['team1', 'team2'])
    expect(series.games.every((game) => game.bans === undefined)).toBe(true)
    expect(getWins(series)).toEqual({ team1: 1, team2: 1 })
    expect(isSeriesOver(series)).toBe(false)
    expect(defaultFirstPick(series, 3)).toBe('team1')
  })

  it('locks exactly 20 distinct champions with no repeat across the four pick lists', () => {
    const { series } = buildDemoScenario()

    const pickLists = series.games.flatMap((game) => [
      game.picks.team1,
      game.picks.team2,
    ])
    expect(pickLists).toHaveLength(4)
    for (const picks of pickLists) {
      expect(picks).toHaveLength(5)
    }

    const allPicks = pickLists.flat()
    expect(new Set(allPicks).size).toBe(20)

    const lockedIds = getLockedChampions(series)
    expect(lockedIds.size).toBe(20)
    expect([...lockedIds].sort()).toEqual([...allPicks].sort())
  })

  it('fills every pool cell with the expected champions per prio level', () => {
    const { pools } = buildDemoScenario()

    expect(pools).toEqual({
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
    })
  })

  it('keeps every champion in a single prio level per team and role', () => {
    const { pools } = buildDemoScenario()

    for (const team of TEAMS) {
      for (const role of ROLES) {
        expect(Object.keys(pools[team][role]).sort()).toEqual(
          [...PRIO_LEVELS].sort(),
        )

        const roleIds = PRIO_LEVELS.flatMap((prio) => pools[team][role][prio])
        expect(roleIds.length).toBeGreaterThan(0)
        expect(new Set(roleIds).size).toBe(roleIds.length)
      }
    }
  })

  it('leaves at least one role per team with no High Prio champions left', () => {
    const { series, pools } = buildDemoScenario()
    const lockedIds = getLockedChampions(series)

    const team1Summary = getPoolSummary(pools, 'team1', lockedIds)
    const team2Summary = getPoolSummary(pools, 'team2', lockedIds)

    expect(team1Summary.highPrioLeft.Top).toBe(0)
    expect(team2Summary.highPrioLeft.Jungle).toBe(0)

    for (const summary of [team1Summary, team2Summary]) {
      expect(ROLES.some((role) => summary.highPrioLeft[role] === 0)).toBe(true)
      expect(ROLES.some((role) => summary.highPrioLeft[role] > 0)).toBe(true)
    }
  })

  it('is deterministic and returns separate objects on every call', () => {
    const first = buildDemoScenario()
    const second = buildDemoScenario()

    expect(second).toEqual(first)
    expect(second.series).not.toBe(first.series)
    expect(second.pools).not.toBe(first.pools)
  })
})
