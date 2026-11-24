import { describe, expect, it } from 'vitest'
import { getLockedChampions } from '../engine/rules'
import type { Champion } from './championParser'
import { createChampionNameResolver } from './championResolver'
import {
  buildForkedSeries,
  getForkableGameNumbers,
  inferBestOf,
} from './seriesFork'
import type { ImportedGame, ImportedSeries } from './seriesImport'

const TEAM_1 = { id: 'team-ew', name: 'Emerald Wolves' } as const
const TEAM_2 = { id: 'team-ah', name: 'Amber Hawks' } as const

function makeInventedCatalog(count: number): Champion[] {
  const champions: Champion[] = []

  for (let index = 1; index <= count; index += 1) {
    const padded = String(index).padStart(2, '0')
    champions.push({
      id: `HeroKey${padded}`,
      name: `Hero ${padded}`,
      iconUrl: `https://example.test/img/HeroKey${padded}.png`,
      tags: ['Fighter'],
    })
  }

  return champions
}

function makeValidGame(
  gameNumber: number,
  winnerTeamId: string,
  startHeroIndex: number,
): ImportedGame {
  const team1Picks: string[] = []
  const team2Picks: string[] = []

  for (let offset = 0; offset < 5; offset += 1) {
    const p1 = String(startHeroIndex + offset).padStart(2, '0')
    const p2 = String(startHeroIndex + 5 + offset).padStart(2, '0')
    team1Picks.push(`Hero ${p1}`)
    team2Picks.push(`Hero ${p2}`)
  }

  return {
    gameNumber,
    finished: true,
    winnerTeamId,
    picksByTeamId: {
      [TEAM_1.id]: team1Picks,
      [TEAM_2.id]: team2Picks,
    },
  }
}

function makeCleanFiveGameSeries(): ImportedSeries {
  const games: ImportedGame[] = [
    makeValidGame(1, TEAM_1.id, 1),
    makeValidGame(2, TEAM_2.id, 11),
    makeValidGame(3, TEAM_1.id, 21),
    makeValidGame(4, TEAM_2.id, 31),
    makeValidGame(5, TEAM_1.id, 41),
  ]

  return {
    id: 'series-five',
    event: 'Aurora Invitational',
    stage: 'Grand Finals',
    scheduledStart: '2026-10-01T18:00:00Z',
    teamsLabel: 'Emerald Wolves vs Amber Hawks',
    teams: [TEAM_1, TEAM_2],
    games,
    validGameCount: 5,
  }
}

describe('inferBestOf', () => {
  it('infers Bo5 when either team reaches 3 or more wins, including 3-0 sweeps', () => {
    expect(inferBestOf(makeCleanFiveGameSeries())).toBe(5)

    const sweepBo5: ImportedSeries = {
      ...makeCleanFiveGameSeries(),
      games: [
        makeValidGame(1, TEAM_1.id, 1),
        makeValidGame(2, TEAM_1.id, 11),
        makeValidGame(3, TEAM_1.id, 21),
      ],
      validGameCount: 3,
    }
    expect(inferBestOf(sweepBo5)).toBe(5)
  })

  it('infers Bo3 when neither team has 3 wins and the series has more than one game', () => {
    const threeGameBo3: ImportedSeries = {
      ...makeCleanFiveGameSeries(),
      games: [
        makeValidGame(1, TEAM_1.id, 1),
        makeValidGame(2, TEAM_2.id, 11),
        makeValidGame(3, TEAM_1.id, 21),
      ],
      validGameCount: 3,
    }
    expect(inferBestOf(threeGameBo3)).toBe(3)

    const unfinishedTwoGame: ImportedSeries = {
      ...makeCleanFiveGameSeries(),
      games: [
        makeValidGame(1, TEAM_1.id, 1),
        {
          gameNumber: 2,
          finished: false,
          winnerTeamId: null,
          picksByTeamId: { [TEAM_1.id]: [], [TEAM_2.id]: [] },
        },
      ],
      validGameCount: 1,
    }
    expect(inferBestOf(unfinishedTwoGame)).toBe(3)
  })

  it('infers Bo1 when the series has zero or one game', () => {
    const singleGame: ImportedSeries = {
      ...makeCleanFiveGameSeries(),
      games: [makeValidGame(1, TEAM_1.id, 1)],
      validGameCount: 1,
    }
    expect(inferBestOf(singleGame)).toBe(1)

    const zeroGames: ImportedSeries = {
      ...makeCleanFiveGameSeries(),
      teams: null,
      games: [],
      validGameCount: 0,
    }
    expect(inferBestOf(zeroGames)).toBe(1)
  })
})

describe('getForkableGameNumbers', () => {
  it('returns only valid prefix game numbers where the series is not yet over', () => {
    const fiveGameSeries = makeCleanFiveGameSeries()
    expect(getForkableGameNumbers(fiveGameSeries, 5)).toEqual([1, 2, 3, 4])
    expect(getForkableGameNumbers(fiveGameSeries, 3)).toEqual([1, 2])
    expect(getForkableGameNumbers(fiveGameSeries, 1)).toEqual([])

    const sweepThreeZero: ImportedSeries = {
      ...fiveGameSeries,
      games: [
        makeValidGame(1, TEAM_1.id, 1),
        makeValidGame(2, TEAM_1.id, 11),
        makeValidGame(3, TEAM_1.id, 21),
      ],
      validGameCount: 3,
    }
    expect(getForkableGameNumbers(sweepThreeZero, 5)).toEqual([1, 2])
    expect(getForkableGameNumbers(sweepThreeZero, 3)).toEqual([1])
  })
})

describe('buildForkedSeries', () => {
  it('forks a clean 5-game series after game 3 with locked champions matching the engine', () => {
    const catalog = makeInventedCatalog(50)
    const resolver = createChampionNameResolver(catalog)
    const imported = makeCleanFiveGameSeries()

    const result = buildForkedSeries(imported, resolver, 3, 5)
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const forked = result.value
    expect(forked.bestOf).toBe(5)
    expect(forked.team1Name).toBe('Emerald Wolves')
    expect(forked.team2Name).toBe('Amber Hawks')
    expect(forked.games).toHaveLength(3)
    expect(forked.games.map((game) => game.winner)).toEqual([
      'team1',
      'team2',
      'team1',
    ])
    expect(forked.games.every((game) => game.bans === undefined)).toBe(true)

    const expectedLocked = new Set<string>()
    for (let index = 1; index <= 30; index += 1) {
      expectedLocked.add(`HeroKey${String(index).padStart(2, '0')}`)
    }

    expect(getLockedChampions(forked)).toEqual(expectedLocked)
  })

  it('returns UnknownChampions with deduplicated unmatched names in games up to forkAfterGame', () => {
    const catalog = makeInventedCatalog(50)
    const resolver = createChampionNameResolver(catalog)
    const base = makeCleanFiveGameSeries()

    const game1WithUnknowns: ImportedGame = {
      ...base.games[0]!,
      picksByTeamId: {
        [TEAM_1.id]: ['Mystery Fox', 'Hero 02', 'Hero 03', 'Hero 04', 'Hero 05'],
        [TEAM_2.id]: ['Hero 06', 'Phantom Owl', 'Hero 08', 'Hero 09', 'Hero 10'],
      },
    }
    const game2WithRepeatUnknown: ImportedGame = {
      ...base.games[1]!,
      picksByTeamId: {
        [TEAM_1.id]: ['Mystery Fox', 'Hero 12', 'Hero 13', 'Hero 14', 'Hero 15'],
        [TEAM_2.id]: ['Hero 16', 'Hero 17', 'Hero 18', 'Hero 19', 'Hero 20'],
      },
    }
    const game3WithLaterUnknown: ImportedGame = {
      ...base.games[2]!,
      picksByTeamId: {
        [TEAM_1.id]: ['Later Sprite', 'Hero 22', 'Hero 23', 'Hero 24', 'Hero 25'],
        [TEAM_2.id]: ['Hero 26', 'Hero 27', 'Hero 28', 'Hero 29', 'Hero 30'],
      },
    }

    const imported: ImportedSeries = {
      ...base,
      games: [
        game1WithUnknowns,
        game2WithRepeatUnknown,
        game3WithLaterUnknown,
        base.games[3]!,
        base.games[4]!,
      ],
    }

    const result = buildForkedSeries(imported, resolver, 2, 5)
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'UnknownChampions',
        names: ['Mystery Fox', 'Phantom Owl'],
      },
    })
  })

  it('returns InvalidForkPoint when forkAfterGame is out of range, non-integer, or teams are missing', () => {
    const resolver = createChampionNameResolver(makeInventedCatalog(50))
    const imported = {
      ...makeCleanFiveGameSeries(),
      validGameCount: 2,
    }

    expect(buildForkedSeries(imported, resolver, 0, 5)).toEqual({
      ok: false,
      error: { code: 'InvalidForkPoint' },
    })
    expect(buildForkedSeries(imported, resolver, 1.5, 5)).toEqual({
      ok: false,
      error: { code: 'InvalidForkPoint' },
    })
    expect(buildForkedSeries(imported, resolver, 3, 5)).toEqual({
      ok: false,
      error: { code: 'InvalidForkPoint' },
    })
    expect(
      buildForkedSeries({ ...imported, teams: null }, resolver, 1, 5),
    ).toEqual({
      ok: false,
      error: { code: 'InvalidForkPoint' },
    })
  })

  it('returns SeriesAlreadyOver when the series has ended at or before forkAfterGame', () => {
    const resolver = createChampionNameResolver(makeInventedCatalog(50))
    const fiveGameSeries = makeCleanFiveGameSeries()

    // Forking at Game 5 of a 3-2 Bo5 leaves no next game to draft
    expect(buildForkedSeries(fiveGameSeries, resolver, 5, 5)).toEqual({
      ok: false,
      error: { code: 'SeriesAlreadyOver' },
    })

    // Overriding to Bo3: Team 1 reaches 2 wins in Game 3, so both Game 3 and Game 4 are already over
    expect(buildForkedSeries(fiveGameSeries, resolver, 3, 3)).toEqual({
      ok: false,
      error: { code: 'SeriesAlreadyOver' },
    })
    expect(buildForkedSeries(fiveGameSeries, resolver, 4, 3)).toEqual({
      ok: false,
      error: { code: 'SeriesAlreadyOver' },
    })

    // Bo1 ends after Game 1
    expect(buildForkedSeries(fiveGameSeries, resolver, 1, 1)).toEqual({
      ok: false,
      error: { code: 'SeriesAlreadyOver' },
    })
  })

  it('returns EngineRejected when replayed picks violate Fearless Draft rules', () => {
    const resolver = createChampionNameResolver(makeInventedCatalog(50))
    const base = makeCleanFiveGameSeries()

    // Hero 01 was picked in Game 1 and illegally picked again in Game 2
    const repeatPickGame2: ImportedGame = {
      ...base.games[1]!,
      picksByTeamId: {
        [TEAM_1.id]: ['Hero 01', 'Hero 12', 'Hero 13', 'Hero 14', 'Hero 15'],
        [TEAM_2.id]: ['Hero 16', 'Hero 17', 'Hero 18', 'Hero 19', 'Hero 20'],
      },
    }

    const nonFearlessSeries: ImportedSeries = {
      ...base,
      games: [base.games[0]!, repeatPickGame2, base.games[2]!],
      validGameCount: 3,
    }

    expect(buildForkedSeries(nonFearlessSeries, resolver, 2, 5)).toEqual({
      ok: false,
      error: {
        code: 'EngineRejected',
        engineError: {
          code: 'ChampionLocked',
          championId: 'HeroKey01',
        },
      },
    })
  })
})
