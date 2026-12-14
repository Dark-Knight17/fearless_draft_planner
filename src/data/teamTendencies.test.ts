import { describe, expect, it } from 'vitest'
import type { Champion } from './championParser'
import { createChampionNameResolver } from './championResolver'
import type { ImportedGame, ImportedSeries, ImportedTeam } from './seriesImport'
import {
  aggregateTeamTendencies,
  formatTendencyDate,
  formatTendencySampleLine,
  getChampionLockStatus,
  getLockedChampionsForImportedSeries,
} from './teamTendencies'

const TEAM_ALPHA: ImportedTeam = { id: 'team-alpha', name: 'Cinder Hawks' }
const TEAM_BETA: ImportedTeam = { id: 'team-beta', name: 'Glass Harbor' }
const TEAM_SHADOW: ImportedTeam = { id: 'team-shadow', name: 'Cinder Hawks' }

function makeCatalog(): Champion[] {
  const names = [
    ['Ashblade', 'Ashblade'],
    ['Bramble', 'Bramble'],
    ['Cinderwing', 'Cinderwing'],
    ['Dawncrest', 'Dawncrest'],
    ['Emberhorn', 'Emberhorn'],
    ['Frostveil', 'Frostveil'],
    ['Gloomfang', 'Gloomfang'],
    ['Hollowreed', 'Hollowreed'],
    ['Ironbloom', 'Ironbloom'],
    ['Jadeclaw', 'Jadeclaw'],
    ['Kestrel', 'Kestrel'],
    ['Loomweaver', 'Loomweaver'],
  ] as const

  return names.map(([id, name]) => ({
    id,
    name,
    iconUrl: `https://example.test/img/${id}.png`,
    tags: ['Fighter'],
  }))
}

function makeGame(
  gameNumber: number,
  winnerTeamId: string | null,
  picksByTeamId: Readonly<Record<string, readonly string[]>>,
  finished = true,
): ImportedGame {
  return {
    gameNumber,
    finished,
    winnerTeamId,
    picksByTeamId,
  }
}

function makeSeries(
  id: string,
  scheduledStart: string,
  teams: readonly [ImportedTeam, ImportedTeam],
  games: readonly ImportedGame[],
): ImportedSeries {
  return {
    id,
    event: 'Lantern Cup',
    stage: 'Playoffs',
    scheduledStart,
    teamsLabel: `${teams[0].name} vs ${teams[1].name}`,
    teams,
    games,
    validGameCount: games.filter((game) => game.finished).length,
  }
}

describe('aggregateTeamTendencies', () => {
  it('counts games and wins per champion and deduplicates repeat picks within a single game', () => {
    const catalog = makeCatalog()
    const resolver = createChampionNameResolver(catalog)
    const championsById = new Map(catalog.map((champion) => [champion.id, champion]))

    const earlierSeries = makeSeries(
      'series-1',
      '2026-03-12T17:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Ashblade', 'Ashblade', 'Bramble', 'Cinderwing'],
          [TEAM_BETA.id]: ['Frostveil', 'Gloomfang'],
        }),
        makeGame(2, TEAM_BETA.id, {
          [TEAM_ALPHA.id]: ['Ashblade', 'Dawncrest'],
          [TEAM_BETA.id]: ['Hollowreed', 'Ironbloom'],
        }),
      ],
    )

    const secondSeries = makeSeries(
      'series-2',
      '2026-10-04T19:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Ashblade', 'Bramble'],
          [TEAM_BETA.id]: ['Jadeclaw'],
        }),
        // Unfinished game should not be counted
        makeGame(
          2,
          null,
          {
            [TEAM_ALPHA.id]: ['Emberhorn'],
            [TEAM_BETA.id]: ['Kestrel'],
          },
          false,
        ),
      ],
    )

    const result = aggregateTeamTendencies(
      [earlierSeries, secondSeries],
      TEAM_ALPHA.id,
      '2026-10-10T12:00:00Z',
      { resolver, championsById },
    )

    expect(result.gameCount).toBe(3)
    expect(result.rows).toEqual([
      {
        championKey: 'Ashblade',
        championId: 'Ashblade',
        championName: 'Ashblade',
        games: 3,
        wins: 2,
        lastPlayedIso: '2026-10-04T19:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-04T19:00:00Z'),
      },
      {
        championKey: 'Bramble',
        championId: 'Bramble',
        championName: 'Bramble',
        games: 2,
        wins: 2,
        lastPlayedIso: '2026-10-04T19:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-04T19:00:00Z'),
      },
      {
        championKey: 'Cinderwing',
        championId: 'Cinderwing',
        championName: 'Cinderwing',
        games: 1,
        wins: 1,
        lastPlayedIso: '2026-03-12T17:00:00.000Z',
        lastPlayedMs: Date.parse('2026-03-12T17:00:00Z'),
      },
      {
        championKey: 'Dawncrest',
        championId: 'Dawncrest',
        championName: 'Dawncrest',
        games: 1,
        wins: 0,
        lastPlayedIso: '2026-03-12T17:00:00.000Z',
        lastPlayedMs: Date.parse('2026-03-12T17:00:00Z'),
      },
    ])
  })

  it('excludes games on or after the cutoff date and series without valid dates', () => {
    const cutoff = '2026-06-15T15:00:00Z'
    const beforeSeries = makeSeries(
      'series-before',
      '2026-06-15T14:59:59Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Ashblade'],
          [TEAM_BETA.id]: ['Frostveil'],
        }),
      ],
    )
    const exactCutoffSeries = makeSeries(
      'series-exact',
      cutoff,
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Bramble'],
          [TEAM_BETA.id]: ['Gloomfang'],
        }),
      ],
    )
    const afterSeries = makeSeries(
      'series-after',
      '2026-06-20T15:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Cinderwing'],
          [TEAM_BETA.id]: ['Hollowreed'],
        }),
      ],
    )
    const undatedSeries = makeSeries(
      'series-undated',
      '',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Dawncrest'],
          [TEAM_BETA.id]: ['Ironbloom'],
        }),
      ],
    )

    const result = aggregateTeamTendencies(
      [beforeSeries, exactCutoffSeries, afterSeries, undatedSeries],
      TEAM_ALPHA.id,
      cutoff,
    )

    expect(result.gameCount).toBe(1)
    expect(result.rows.map((row) => row.championName)).toEqual(['Ashblade'])
  })

  it('matches teams strictly by ID even when two teams share the exact same display name', () => {
    expect(TEAM_ALPHA.name).toBe(TEAM_SHADOW.name)

    const alphaSeries = makeSeries(
      'series-alpha',
      '2026-04-01T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Ashblade'],
          [TEAM_BETA.id]: ['Frostveil'],
        }),
      ],
    )

    const shadowSeries = makeSeries(
      'series-shadow',
      '2026-04-05T12:00:00Z',
      [TEAM_SHADOW, TEAM_BETA],
      [
        makeGame(1, TEAM_SHADOW.id, {
          [TEAM_SHADOW.id]: ['Kestrel', 'Loomweaver'],
          [TEAM_BETA.id]: ['Jadeclaw'],
        }),
      ],
    )

    const alphaResult = aggregateTeamTendencies(
      [alphaSeries, shadowSeries],
      TEAM_ALPHA.id,
      '2026-05-01T00:00:00Z',
    )
    const shadowResult = aggregateTeamTendencies(
      [alphaSeries, shadowSeries],
      TEAM_SHADOW.id,
      '2026-05-01T00:00:00Z',
    )

    expect(alphaResult.gameCount).toBe(1)
    expect(alphaResult.rows.map((row) => row.championName)).toEqual(['Ashblade'])

    expect(shadowResult.gameCount).toBe(1)
    expect(shadowResult.rows.map((row) => row.championName)).toEqual([
      'Kestrel',
      'Loomweaver',
    ])
  })

  it('sorts by Games desc, then Wins desc, then Champion name A–Z on ties', () => {
    const series = makeSeries(
      'series-sort',
      '2026-04-10T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Jadeclaw', 'Bramble', 'Ashblade'],
          [TEAM_BETA.id]: ['Frostveil'],
        }),
        makeGame(2, TEAM_BETA.id, {
          [TEAM_ALPHA.id]: ['Jadeclaw', 'Bramble', 'Dawncrest'],
          [TEAM_BETA.id]: ['Gloomfang'],
        }),
        makeGame(3, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Dawncrest', 'Cinderwing'],
          [TEAM_BETA.id]: ['Hollowreed'],
        }),
        makeGame(4, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Dawncrest', 'Ashblade'],
          [TEAM_BETA.id]: ['Ironbloom'],
        }),
      ],
    )

    // Expected counts for TEAM_ALPHA:
    // Dawncrest: 3 games, 2 wins
    // Ashblade: 2 games, 2 wins
    // Bramble: 2 games, 1 win
    // Jadeclaw: 2 games, 1 win (tie with Bramble -> Bramble before Jadeclaw)
    // Cinderwing: 1 game, 1 win
    const result = aggregateTeamTendencies(
      [series],
      TEAM_ALPHA.id,
      '2026-05-01T00:00:00Z',
    )

    expect(
      result.rows.map((row) => ({
        name: row.championName,
        games: row.games,
        wins: row.wins,
      })),
    ).toEqual([
      { name: 'Dawncrest', games: 3, wins: 2 },
      { name: 'Ashblade', games: 2, wins: 2 },
      { name: 'Bramble', games: 2, wins: 1 },
      { name: 'Jadeclaw', games: 2, wins: 1 },
      { name: 'Cinderwing', games: 1, wins: 1 },
    ])
  })

  it('returns an empty result with gameCount 0 when the team has no earlier games', () => {
    const futureSeries = makeSeries(
      'series-future',
      '2026-09-01T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Ashblade'],
          [TEAM_BETA.id]: ['Frostveil'],
        }),
      ],
    )

    const result = aggregateTeamTendencies(
      [futureSeries],
      TEAM_ALPHA.id,
      '2026-08-01T12:00:00Z',
    )

    expect(result).toEqual({
      teamId: TEAM_ALPHA.id,
      rows: [],
      gameCount: 0,
      dateRange: null,
    })
    expect(formatTendencySampleLine(result.gameCount, result.dateRange)).toBe(
      'No earlier games for this team in the loaded data.',
    )
  })

  it('computes the exact date range across counted games and formats sample lines cleanly', () => {
    const oldest = makeSeries(
      'series-oldest',
      '2026-03-12T10:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Ashblade'],
          [TEAM_BETA.id]: ['Frostveil'],
        }),
      ],
    )
    const middle = makeSeries(
      'series-middle',
      '2026-06-18T10:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_BETA.id, {
          [TEAM_ALPHA.id]: ['Bramble'],
          [TEAM_BETA.id]: ['Gloomfang'],
        }),
      ],
    )
    const newest = makeSeries(
      'series-newest',
      '2026-10-04T10:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Ashblade'],
          [TEAM_BETA.id]: ['Hollowreed'],
        }),
      ],
    )
    // Unrelated earlier series without TEAM_ALPHA should not widen the range
    const unrelatedEarlier = makeSeries(
      'series-other',
      '2025-01-01T10:00:00Z',
      [TEAM_SHADOW, TEAM_BETA],
      [
        makeGame(1, TEAM_SHADOW.id, {
          [TEAM_SHADOW.id]: ['Kestrel'],
          [TEAM_BETA.id]: ['Jadeclaw'],
        }),
      ],
    )

    const result = aggregateTeamTendencies(
      [newest, unrelatedEarlier, oldest, middle],
      TEAM_ALPHA.id,
      '2026-11-01T00:00:00Z',
    )

    expect(result.gameCount).toBe(3)
    expect(result.dateRange).toEqual({
      earliestIso: '2026-03-12T10:00:00.000Z',
      latestIso: '2026-10-04T10:00:00.000Z',
      earliestMs: Date.parse('2026-03-12T10:00:00Z'),
      latestMs: Date.parse('2026-10-04T10:00:00Z'),
    })
    expect(formatTendencySampleLine(result.gameCount, result.dateRange)).toBe(
      'Based on 3 games, 12 Mar – 4 Oct 2026',
    )
    expect(formatTendencyDate(Date.parse('2026-10-04T10:00:00Z'))).toBe(
      '4 Oct 2026',
    )

    // Cross-year formatting includes both years
    expect(
      formatTendencySampleLine(2, {
        earliestIso: '2025-11-10T10:00:00.000Z',
        latestIso: '2026-02-03T10:00:00.000Z',
        earliestMs: Date.parse('2025-11-10T10:00:00Z'),
        latestMs: Date.parse('2026-02-03T10:00:00Z'),
      }),
    ).toBe('Based on 2 games, 10 Nov 2025 – 3 Feb 2026')
  })
})

describe('getLockedChampionsForImportedSeries', () => {
  it('marks a champion picked in Game 1 as Available when Game 1 is selected and Locked when Game 2 is selected', () => {
    const catalog = makeCatalog()
    const resolver = createChampionNameResolver(catalog)

    const selectedSeries = makeSeries(
      'series-selected',
      '2026-10-12T18:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: [
            'Ashblade',
            'Bramble',
            'Cinderwing',
            'Dawncrest',
            'Emberhorn',
          ],
          [TEAM_BETA.id]: [
            'Frostveil',
            'Gloomfang',
            'Hollowreed',
            'Ironbloom',
            'Jadeclaw',
          ],
        }),
        makeGame(2, TEAM_BETA.id, {
          [TEAM_ALPHA.id]: ['Kestrel'],
          [TEAM_BETA.id]: ['Loomweaver'],
        }),
      ],
    )

    const lockedForGame1 = getLockedChampionsForImportedSeries(
      selectedSeries,
      1,
      resolver,
    )
    expect(getChampionLockStatus('Ashblade', lockedForGame1)).toBe('Available')
    expect(getChampionLockStatus('Frostveil', lockedForGame1)).toBe('Available')
    expect(getChampionLockStatus('Kestrel', lockedForGame1)).toBe('Available')

    const lockedForGame2 = getLockedChampionsForImportedSeries(
      selectedSeries,
      2,
      resolver,
    )
    // Both teams' Game 1 picks are locked (Hard Fearless)
    expect(getChampionLockStatus('Ashblade', lockedForGame2)).toBe('Locked')
    expect(getChampionLockStatus('Frostveil', lockedForGame2)).toBe('Locked')
    // Game 2 picks are still Available before Game 2
    expect(getChampionLockStatus('Kestrel', lockedForGame2)).toBe('Available')
    expect(getChampionLockStatus('Loomweaver', lockedForGame2)).toBe('Available')
  })
})
