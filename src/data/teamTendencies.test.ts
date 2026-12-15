import { describe, expect, it } from 'vitest'
import { createSeries, recordGame } from '../engine/rules'
import type { Champion } from './championParser'
import { createChampionNameResolver } from './championResolver'
import type { ImportedGame, ImportedSeries, ImportedTeam } from './seriesImport'
import {
  aggregateTeamTendencies,
  classifyPickPhase,
  comparePatchVersions,
  computePresencePct,
  countAvailableChampionsByRole,
  filterTendencyRowsByRole,
  formatAvailableRoleCountsLine,
  formatBanCountLabel,
  formatBanLockTag,
  formatChampionLockLabel,
  formatPresenceLabel,
  formatRowRolesLabel,
  formatTeamBaseline,
  formatTendencyDate,
  formatTendencyRecord,
  formatTendencySampleLine,
  formatVsTeamDelta,
  getChampionLockStatus,
  getLatestDateMsInDataset,
  getLatestPatchInDataset,
  getLockedChampionsForImportedSeries,
  getLockInfoByChampionForImportedSeries,
  getLockInfoByChampionForSeries,
  getMostRecentRosterForTeam,
  getSelectedSeriesPatch,
  getSharedAvailableTopChampions,
  getStartingPlayerIdsForTeam,
  getTendencyWindowMode,
  getVsTeamDelta,
  hasAnyVsTeamDelta,
  inferPlayerRoles,
  isLowSample,
  matchesCurrentRoster,
  sortTendencyRows,
  splitTendencyRowsByLock,
  subtractUtcMonths,
  type TeamTendencyRow,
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
  patch?: string,
): ImportedGame {
  return {
    gameNumber,
    finished,
    winnerTeamId,
    picksByTeamId,
    ...(patch !== undefined ? { patch } : {}),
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
    expect(result.teamWins).toBe(2)
    expect(result.rows).toEqual([
      {
        championKey: 'Ashblade',
        championId: 'Ashblade',
        championName: 'Ashblade',
        games: 3,
        wins: 2,
        lastPlayedIso: '2026-10-04T19:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-04T19:00:00Z'),
        roles: [],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
      {
        championKey: 'Bramble',
        championId: 'Bramble',
        championName: 'Bramble',
        games: 2,
        wins: 2,
        lastPlayedIso: '2026-10-04T19:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-04T19:00:00Z'),
        roles: [],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
      {
        championKey: 'Cinderwing',
        championId: 'Cinderwing',
        championName: 'Cinderwing',
        games: 1,
        wins: 1,
        lastPlayedIso: '2026-03-12T17:00:00.000Z',
        lastPlayedMs: Date.parse('2026-03-12T17:00:00Z'),
        roles: [],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
      {
        championKey: 'Dawncrest',
        championId: 'Dawncrest',
        championName: 'Dawncrest',
        games: 1,
        wins: 0,
        lastPlayedIso: '2026-03-12T17:00:00.000Z',
        lastPlayedMs: Date.parse('2026-03-12T17:00:00Z'),
        roles: [],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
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
      teamWins: 0,
      dateRange: null,
      draftGameCount: 0,
      theirBans: [],
      bannedAgainstThem: [],
    })
    expect(formatTendencySampleLine(result.gameCount, result.dateRange)).toBe(
      'No earlier games for this team in the loaded data.',
    )
  })

  it('computes the exact date range across counted games and formats same-month, same-year, and cross-year sample lines', () => {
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

    // Same-month formatting
    expect(
      formatTendencySampleLine(11, {
        earliestIso: '2026-10-05T10:00:00.000Z',
        latestIso: '2026-10-08T10:00:00.000Z',
        earliestMs: Date.parse('2026-10-05T10:00:00Z'),
        latestMs: Date.parse('2026-10-08T10:00:00Z'),
      }),
    ).toBe('Based on 11 games, 5–8 Oct 2026')

    // Cross-year formatting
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

describe('Fearless lock status and lock source attribution', () => {
  it('attributes lock source accurately for both a team own pick and an opponent pick', () => {
    const catalog = makeCatalog()
    const resolver = createChampionNameResolver(catalog)

    const selectedSeries = makeSeries(
      'series-selected',
      '2026-10-12T18:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_ALPHA.id, {
          [TEAM_ALPHA.id]: ['Ashblade', 'Bramble', 'Cinderwing', 'Dawncrest', 'Emberhorn'],
          [TEAM_BETA.id]: ['Frostveil', 'Gloomfang', 'Hollowreed', 'Ironbloom', 'Jadeclaw'],
        }),
        makeGame(2, TEAM_BETA.id, {
          [TEAM_ALPHA.id]: ['Kestrel'],
          [TEAM_BETA.id]: ['Loomweaver'],
        }),
      ],
    )

    // Game 1: nothing locked yet
    const lockedForGame1 = getLockedChampionsForImportedSeries(
      selectedSeries,
      1,
      resolver,
    )
    expect(getChampionLockStatus('Ashblade', lockedForGame1)).toBe('Available')
    expect(
      getLockInfoByChampionForImportedSeries(selectedSeries, 1, resolver).size,
    ).toBe(0)

    // Game 2: Game 1 picks locked with exact picking team attribution
    const lockInfoGame2 = getLockInfoByChampionForImportedSeries(
      selectedSeries,
      2,
      resolver,
    )
    expect(lockInfoGame2.get('Ashblade')).toEqual({
      gameNumber: 1,
      pickedByTeamId: TEAM_ALPHA.id,
      pickedByTeamName: TEAM_ALPHA.name,
    })
    expect(formatChampionLockLabel(lockInfoGame2.get('Ashblade')!)).toBe(
      'Locked · G1 · picked by Cinder Hawks',
    )

    expect(lockInfoGame2.get('Frostveil')).toEqual({
      gameNumber: 1,
      pickedByTeamId: TEAM_BETA.id,
      pickedByTeamName: TEAM_BETA.name,
    })
    expect(formatChampionLockLabel(lockInfoGame2.get('Frostveil')!)).toBe(
      'Locked · G1 · picked by Glass Harbor',
    )

    // Game 2 picks are not locked when Game 2 is selected, and become locked for Game 3
    expect(lockInfoGame2.has('Kestrel')).toBe(false)
    const lockInfoGame3 = getLockInfoByChampionForImportedSeries(
      selectedSeries,
      3,
      resolver,
    )
    expect(formatChampionLockLabel(lockInfoGame3.get('Kestrel')!)).toBe(
      'Locked · G2 · picked by Cinder Hawks',
    )
    expect(formatChampionLockLabel(lockInfoGame3.get('Loomweaver')!)).toBe(
      'Locked · G2 · picked by Glass Harbor',
    )
  })

  it('splits available rows first and puts locked rows in a separate group preserving sort order', () => {
    const rows: TeamTendencyRow[] = [
      {
        championKey: 'Ashblade',
        championId: 'Ashblade',
        championName: 'Ashblade',
        games: 10,
        wins: 7,
        lastPlayedIso: '2026-10-04T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-04T00:00:00Z'),
        roles: ['Top'],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
      {
        championKey: 'Bramble',
        championId: 'Bramble',
        championName: 'Bramble',
        games: 8,
        wins: 4,
        lastPlayedIso: '2026-10-03T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-03T00:00:00Z'),
        roles: ['Mid'],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
      {
        championKey: 'Cinderwing',
        championId: 'Cinderwing',
        championName: 'Cinderwing',
        games: 6,
        wins: 3,
        lastPlayedIso: '2026-10-02T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-02T00:00:00Z'),
        roles: ['Bot'],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
    ]

    const lockedMap = new Map([
      [
        'Ashblade',
        {
          gameNumber: 1,
          pickedByTeamId: TEAM_BETA.id,
          pickedByTeamName: TEAM_BETA.name,
        },
      ],
    ])

    const split = splitTendencyRowsByLock(rows, lockedMap)
    expect(split.available.map((row) => row.championName)).toEqual([
      'Bramble',
      'Cinderwing',
    ])
    expect(split.locked.map((row) => row.championName)).toEqual(['Ashblade'])
  })
})

describe('record, win rate, and low sample helpers', () => {
  it('formats record with win rate at 5+ games and omits percentage under 5 games', () => {
    expect(formatTendencyRecord(13, 6)).toBe('6–7 · 46%')
    expect(formatTendencyRecord(5, 3)).toBe('3–2 · 60%')
    expect(formatTendencyRecord(4, 4)).toBe('4–0')
    expect(formatTendencyRecord(3, 3)).toBe('3–0')
    expect(formatTendencyRecord(1, 0)).toBe('0–1')
  })

  it('flags low sample at 19 games and not at 20 or 0', () => {
    expect(isLowSample(0)).toBe(false)
    expect(isLowSample(1)).toBe(true)
    expect(isLowSample(19)).toBe(true)
    expect(isLowSample(20)).toBe(false)
    expect(isLowSample(45)).toBe(false)
  })
})

describe('time window filtering (patches and dates)', () => {
  it('sorts patch versions numerically so 14.10 comes after 14.9 and filters Same patch and Last 3 patches', () => {
    expect(comparePatchVersions('14.10', '14.9')).toBeGreaterThan(0)
    expect(comparePatchVersions('14.9', '14.10')).toBeLessThan(0)
    expect(comparePatchVersions('15.1', '14.23')).toBeGreaterThan(0)

    const p14_7 = makeSeries(
      's-14-7',
      '2026-02-01T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(
          1,
          TEAM_ALPHA.id,
          { [TEAM_ALPHA.id]: ['Ashblade'], [TEAM_BETA.id]: ['Frostveil'] },
          true,
          '14.7',
        ),
      ],
    )
    const p14_8 = makeSeries(
      's-14-8',
      '2026-03-01T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(
          1,
          TEAM_ALPHA.id,
          { [TEAM_ALPHA.id]: ['Bramble'], [TEAM_BETA.id]: ['Gloomfang'] },
          true,
          '14.8',
        ),
      ],
    )
    const p14_9 = makeSeries(
      's-14-9',
      '2026-04-01T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(
          1,
          TEAM_ALPHA.id,
          { [TEAM_ALPHA.id]: ['Cinderwing'], [TEAM_BETA.id]: ['Hollowreed'] },
          true,
          '14.9',
        ),
      ],
    )
    const p14_10 = makeSeries(
      's-14-10',
      '2026-05-01T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(
          1,
          TEAM_ALPHA.id,
          { [TEAM_ALPHA.id]: ['Dawncrest'], [TEAM_BETA.id]: ['Ironbloom'] },
          true,
          '14.10',
        ),
      ],
    )
    const selectedOn14_10 = makeSeries(
      's-selected',
      '2026-05-10T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(
          1,
          TEAM_ALPHA.id,
          { [TEAM_ALPHA.id]: ['Emberhorn'], [TEAM_BETA.id]: ['Jadeclaw'] },
          true,
          '14.10',
        ),
      ],
    )

    expect(getSelectedSeriesPatch(selectedOn14_10)).toBe('14.10')
    expect(getTendencyWindowMode(selectedOn14_10)).toBe('patch')

    const allSeries = [p14_7, p14_8, p14_9, p14_10, selectedOn14_10]
    const cutoff = selectedOn14_10.scheduledStart

    const samePatch = aggregateTeamTendencies(allSeries, TEAM_ALPHA.id, cutoff, {
      window: 'same-patch',
      selectedPatch: '14.10',
    })
    expect(samePatch.gameCount).toBe(1)
    expect(samePatch.rows.map((row) => row.championName)).toEqual(['Dawncrest'])

    // Last 3 patches numerically: 14.10, 14.9, 14.8 (excludes 14.7)
    const last3Patches = aggregateTeamTendencies(
      allSeries,
      TEAM_ALPHA.id,
      cutoff,
      {
        window: 'last-3-patches',
        selectedPatch: '14.10',
      },
    )
    expect(last3Patches.gameCount).toBe(3)
    expect(last3Patches.rows.map((row) => row.championName)).toEqual([
      'Bramble',
      'Cinderwing',
      'Dawncrest',
    ])
  })

  it('filters 3-month and 6-month date windows accurately at exact UTC edges', () => {
    const cutoff = '2026-10-15T12:00:00Z'
    const cutoffMs = Date.parse(cutoff)

    // Exact 3-month boundary: 2026-07-15T12:00:00Z
    expect(subtractUtcMonths(cutoffMs, 3)).toBe(Date.parse('2026-07-15T12:00:00Z'))
    // Exact 6-month boundary: 2026-04-15T12:00:00Z
    expect(subtractUtcMonths(cutoffMs, 6)).toBe(Date.parse('2026-04-15T12:00:00Z'))
    // Clamps month-end days cleanly (May 31 - 3 months = Feb 28)
    expect(subtractUtcMonths(Date.parse('2026-05-31T00:00:00Z'), 3)).toBe(
      Date.parse('2026-02-28T00:00:00Z'),
    )

    const inside3mEdge = makeSeries(
      's-3m-in',
      '2026-07-15T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [makeGame(1, TEAM_ALPHA.id, { [TEAM_ALPHA.id]: ['Ashblade'] })],
    )
    const outside3mEdge = makeSeries(
      's-3m-out',
      '2026-07-15T11:59:59Z',
      [TEAM_ALPHA, TEAM_BETA],
      [makeGame(1, TEAM_ALPHA.id, { [TEAM_ALPHA.id]: ['Bramble'] })],
    )
    const inside6mEdge = makeSeries(
      's-6m-in',
      '2026-04-15T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [makeGame(1, TEAM_ALPHA.id, { [TEAM_ALPHA.id]: ['Cinderwing'] })],
    )
    const outside6mEdge = makeSeries(
      's-6m-out',
      '2026-04-15T11:59:59Z',
      [TEAM_ALPHA, TEAM_BETA],
      [makeGame(1, TEAM_ALPHA.id, { [TEAM_ALPHA.id]: ['Dawncrest'] })],
    )

    const allSeries = [inside3mEdge, outside3mEdge, inside6mEdge, outside6mEdge]

    const last3Months = aggregateTeamTendencies(allSeries, TEAM_ALPHA.id, cutoff, {
      window: 'last-3-months',
    })
    expect(last3Months.gameCount).toBe(1)
    expect(last3Months.rows.map((row) => row.championName)).toEqual(['Ashblade'])

    const last6Months = aggregateTeamTendencies(allSeries, TEAM_ALPHA.id, cutoff, {
      window: 'last-6-months',
    })
    expect(last6Months.gameCount).toBe(3)
    expect(last6Months.rows.map((row) => row.championName)).toEqual([
      'Ashblade',
      'Bramble',
      'Cinderwing',
    ])

    const allWindow = aggregateTeamTendencies(allSeries, TEAM_ALPHA.id, cutoff, {
      window: 'all',
    })
    expect(allWindow.gameCount).toBe(4)

    // Without patch data on the selected series, window mode falls back to date
    expect(getTendencyWindowMode(inside3mEdge)).toBe('date')
  })
})

describe('getSharedAvailableTopChampions', () => {
  it('only includes champions appearing in both teams available top 10', () => {
    const makeRows = (keys: readonly string[]): TeamTendencyRow[] =>
      keys.map((key, index) => ({
        championKey: key,
        championId: key,
        championName: key,
        games: 20 - index,
        wins: 10,
        lastPlayedIso: '2026-10-01T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-01T00:00:00Z'),
        roles: [],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      }))

    const team1Available = makeRows([
      'Champ01',
      'Champ02',
      'Champ03',
      'Champ04',
      'Champ05',
      'Champ06',
      'Champ07',
      'Champ08',
      'Champ09',
      'Champ10',
      'Champ11', // 11th -> outside top 10
    ])
    const team2Available = makeRows([
      'Champ11', // top 10 for team 2, but 11th for team 1 -> NOT shared
      'Champ03', // in both top 10s -> shared
      'Champ99',
      'Champ98',
      'Champ97',
      'Champ96',
      'Champ95',
      'Champ94',
      'Champ93',
      'Champ92',
      'Champ01', // 11th for team 2, top 10 for team 1 -> NOT shared
    ])

    const shared = getSharedAvailableTopChampions(team1Available, team2Available)
    expect([...shared]).toEqual(['Champ03'])
  })
})

describe('team baseline, vs-team delta, sorting, and approximate roles', () => {
  it('computes team overall record and vs-team delta including ±0 under 1 point, null under 5 games, and window filtering', () => {
    expect(formatTeamBaseline(82, 30)).toBe('Overall 30–52 · 37%')
    expect(formatTeamBaseline(0, 0)).toBeNull()

    // +9 (45.5% vs 36.6% = +8.9 -> +9)
    expect(formatVsTeamDelta(11, 5, 82, 30)).toBe('+9')
    // −4 (33.3% vs 37.0% = -3.7 -> −4)
    expect(formatVsTeamDelta(6, 2, 27, 10)).toBe('−4')
    // Under 1 percentage point difference -> ±0
    expect(formatVsTeamDelta(5, 3, 100, 60)).toBe('±0')
    expect(formatVsTeamDelta(5, 3, 100, 59)).toBe('+1')
    expect(formatVsTeamDelta(10, 5, 100, 50.8)).toBe('±0')
    // Fewer than 5 games -> null
    expect(formatVsTeamDelta(4, 4, 20, 10)).toBeNull()

    // Structured vs-team delta with display value and screen-reader text
    expect(getVsTeamDelta(10, 7, 100, 59)).toEqual({
      kind: 'positive',
      points: 11,
      display: '+11',
      srText: '11 points above team average',
    })
    expect(getVsTeamDelta(5, 3, 100, 59)).toEqual({
      kind: 'positive',
      points: 1,
      display: '+1',
      srText: '1 point above team average',
    })
    expect(getVsTeamDelta(10, 4, 100, 54)).toEqual({
      kind: 'negative',
      points: -14,
      display: '−14',
      srText: '14 points below team average',
    })
    expect(getVsTeamDelta(5, 3, 100, 61)).toEqual({
      kind: 'negative',
      points: -1,
      display: '−1',
      srText: '1 point below team average',
    })
    expect(getVsTeamDelta(10, 5, 100, 50.8)).toEqual({
      kind: 'neutral',
      points: 0,
      display: '±0',
      srText: 'Within 1 point of team average',
    })
    expect(getVsTeamDelta(4, 4, 20, 10)).toBeNull()

    expect(
      formatBanLockTag({
        gameNumber: 1,
        pickedByTeamId: TEAM_ALPHA.id,
        pickedByTeamName: TEAM_ALPHA.name,
      }),
    ).toBe('Locked · G1')

    const lowSampleRows: TeamTendencyRow[] = [
      {
        championKey: 'Ashblade',
        championId: 'Ashblade',
        championName: 'Ashblade',
        games: 4,
        wins: 3,
        lastPlayedIso: '2026-09-01T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-09-01T00:00:00Z'),
        roles: ['Top'],
        roleSource: 'inferred',
        presencePct: null,
        pickPhase: null,
      },
    ]
    const mixedRows: TeamTendencyRow[] = [
      ...lowSampleRows,
      {
        ...lowSampleRows[0]!,
        championKey: 'Bramble',
        championId: 'Bramble',
        championName: 'Bramble',
        games: 5,
        wins: 4,
      },
    ]
    expect(hasAnyVsTeamDelta(lowSampleRows, 10, 5)).toBe(false)
    expect(hasAnyVsTeamDelta(mixedRows, 10, 5)).toBe(true)
    expect(hasAnyVsTeamDelta(mixedRows, 0, 0)).toBe(false)

    // Baseline follows the window filter
    const oldLoss = makeSeries(
      's-old',
      '2026-01-10T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [makeGame(1, TEAM_BETA.id, { [TEAM_ALPHA.id]: ['Ashblade'] }, true, '14.8')],
    )
    const recentWin = makeSeries(
      's-new',
      '2026-05-01T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [makeGame(1, TEAM_ALPHA.id, { [TEAM_ALPHA.id]: ['Ashblade'] }, true, '14.10')],
    )

    const allWindow = aggregateTeamTendencies(
      [oldLoss, recentWin],
      TEAM_ALPHA.id,
      '2026-05-10T12:00:00Z',
      { window: 'all' },
    )
    expect(formatTeamBaseline(allWindow.gameCount, allWindow.teamWins)).toBe(
      'Overall 1–1 · 50%',
    )

    const samePatchWindow = aggregateTeamTendencies(
      [oldLoss, recentWin],
      TEAM_ALPHA.id,
      '2026-05-10T12:00:00Z',
      { window: 'same-patch', selectedPatch: '14.10' },
    )
    expect(
      formatTeamBaseline(samePatchWindow.gameCount, samePatchWindow.teamWins),
    ).toBe('Overall 1–0 · 100%')
  })

  it('sorts by Win rate (under-5-game rows last, tie-breaks by games then name) and Most recent (date then games)', () => {
    const rows: TeamTendencyRow[] = [
      {
        championKey: 'OneAndOh',
        championId: 'OneAndOh',
        championName: 'OneAndOh',
        games: 1,
        wins: 1, // 100% but <5 games -> must go to end in Win rate sort
        lastPlayedIso: '2026-10-09T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-09T00:00:00Z'),
        roles: ['Top'],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
      {
        championKey: 'Alpha60',
        championId: 'Alpha60',
        championName: 'Alpha60',
        games: 5,
        wins: 3, // 60%
        lastPlayedIso: '2026-10-01T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-01T00:00:00Z'),
        roles: ['Mid'],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
      {
        championKey: 'Beta60MoreGames',
        championId: 'Beta60MoreGames',
        championName: 'Beta60MoreGames',
        games: 10,
        wins: 6, // 60%, more games -> ahead of Alpha60 on tie
        lastPlayedIso: '2026-10-05T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-05T00:00:00Z'),
        roles: ['Jungle'],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
      {
        championKey: 'Zeta60SameGames',
        championId: 'Zeta60SameGames',
        championName: 'Zeta60SameGames',
        games: 5,
        wins: 3, // 60%, same games as Alpha60 -> Alpha60 first alphabetically
        lastPlayedIso: '2026-10-05T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-05T00:00:00Z'),
        roles: ['Bot'],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
      {
        championKey: 'TopRate',
        championId: 'TopRate',
        championName: 'TopRate',
        games: 5,
        wins: 4, // 80%
        lastPlayedIso: '2026-09-20T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-09-20T00:00:00Z'),
        roles: ['Support'],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
    ]

    expect(sortTendencyRows(rows, 'win-rate').map((r) => r.championName)).toEqual([
      'TopRate',
      'Beta60MoreGames',
      'Alpha60',
      'Zeta60SameGames',
      'OneAndOh',
    ])

    expect(
      sortTendencyRows(rows, 'most-recent').map((r) => r.championName),
    ).toEqual([
      'OneAndOh',
      'Beta60MoreGames', // Oct 5, 10 games ahead of Zeta60SameGames (Oct 5, 5 games)
      'Zeta60SameGames',
      'Alpha60',
      'TopRate',
    ])
  })

  it('filters by role and counts available champions by role including flex picks', () => {
    const rows: TeamTendencyRow[] = [
      {
        championKey: 'Ornn',
        championId: 'Ornn',
        championName: 'Ornn',
        games: 6,
        wins: 4,
        lastPlayedIso: '2026-10-01T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-01T00:00:00Z'),
        roles: ['Top'],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
      {
        championKey: 'Gragas',
        championId: 'Gragas',
        championName: 'Gragas',
        games: 5,
        wins: 3,
        lastPlayedIso: '2026-10-02T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-02T00:00:00Z'),
        roles: ['Top', 'Jungle'],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
      {
        championKey: 'Ahri',
        championId: 'Ahri',
        championName: 'Ahri',
        games: 4,
        wins: 2,
        lastPlayedIso: '2026-10-03T00:00:00.000Z',
        lastPlayedMs: Date.parse('2026-10-03T00:00:00Z'),
        roles: ['Mid'],
        roleSource: 'approx',
        presencePct: null,
        pickPhase: null,
      },
    ]

    expect(filterTendencyRowsByRole(rows, 'Top').map((r) => r.championName)).toEqual([
      'Ornn',
      'Gragas',
    ])
    expect(filterTendencyRowsByRole(rows, 'Jungle').map((r) => r.championName)).toEqual([
      'Gragas',
    ])

    // Only available rows are counted (e.g. if Ornn is locked, exclude it first)
    const availableOnly = rows.slice(1)
    const counts = countAvailableChampionsByRole(availableOnly)
    expect(counts).toEqual({
      Top: 1,
      Jungle: 1,
      Mid: 1,
      Bot: 0,
      Support: 0,
    })
    expect(formatAvailableRoleCountsLine(counts)).toBe(
      'Available (approx.): Top 1 · Jungle 1 · Mid 1 · Bot 0 · Support 0',
    )
  })
})

describe('presence, pick phase, and bans aggregation', () => {
  it('classifies pick phase at exact two-thirds boundaries', () => {
    // 2/3 -> 1st phase; 1/3 -> Both; 3/5 (60%) -> Both; 4/6 (66.7%) -> 1st phase
    expect(classifyPickPhase(2, 1, 3)).toBe('1st phase')
    expect(classifyPickPhase(1, 2, 3)).toBe('2nd phase')
    expect(classifyPickPhase(3, 2, 5)).toBe('Both')
    expect(classifyPickPhase(2, 3, 5)).toBe('Both')
    expect(classifyPickPhase(4, 2, 6)).toBe('1st phase')
    expect(classifyPickPhase(2, 4, 6)).toBe('2nd phase')
    expect(classifyPickPhase(0, 0, 0)).toBeNull()

    expect(computePresencePct(3, 2, 8)).toBe(63)
    expect(formatPresenceLabel(61)).toBe('Presence 61%')
    expect(formatBanCountLabel(24, 82)).toBe('Banned in 24 of 82')
  })

  it('computes team presence, pick phases, Their bans, and Banned against them without adding ban-only champions to picks', () => {
    const g1: ImportedGame = {
      gameNumber: 1,
      finished: true,
      winnerTeamId: TEAM_ALPHA.id,
      picksByTeamId: {
        [TEAM_ALPHA.id]: ['Ashblade', 'Bramble'],
        [TEAM_BETA.id]: ['Frostveil'],
      },
      draftActions: [
        { sequence: 1, teamId: TEAM_ALPHA.id, action: 'ban', champion: 'BanOnlyChamp' },
        { sequence: 2, teamId: TEAM_BETA.id, action: 'ban', champion: 'OppBanChamp' },
        { sequence: 7, teamId: TEAM_ALPHA.id, action: 'pick', champion: 'Ashblade' },
        { sequence: 18, teamId: TEAM_ALPHA.id, action: 'pick', champion: 'Bramble' },
      ],
    }
    const g2: ImportedGame = {
      gameNumber: 2,
      finished: true,
      winnerTeamId: TEAM_BETA.id,
      picksByTeamId: {
        [TEAM_ALPHA.id]: ['Ashblade', 'Bramble'],
        [TEAM_BETA.id]: ['Gloomfang'],
      },
      draftActions: [
        { sequence: 1, teamId: TEAM_ALPHA.id, action: 'ban', champion: 'BanOnlyChamp' },
        { sequence: 2, teamId: TEAM_BETA.id, action: 'ban', champion: 'OppBanChamp' },
        { sequence: 10, teamId: TEAM_ALPHA.id, action: 'pick', champion: 'Ashblade' },
        { sequence: 19, teamId: TEAM_ALPHA.id, action: 'pick', champion: 'Bramble' },
      ],
    }
    const g3: ImportedGame = {
      gameNumber: 3,
      finished: true,
      winnerTeamId: TEAM_ALPHA.id,
      picksByTeamId: {
        [TEAM_ALPHA.id]: ['Ashblade', 'Cinderwing'],
        [TEAM_BETA.id]: ['Hollowreed'],
      },
      draftActions: [
        { sequence: 1, teamId: TEAM_ALPHA.id, action: 'ban', champion: 'Bramble' },
        { sequence: 2, teamId: TEAM_BETA.id, action: 'ban', champion: 'Ashblade' },
        { sequence: 17, teamId: TEAM_ALPHA.id, action: 'pick', champion: 'Ashblade' },
        { sequence: 12, teamId: TEAM_ALPHA.id, action: 'pick', champion: 'Cinderwing' },
      ],
    }

    const histSeries = makeSeries(
      's-draft-hist',
      '2026-09-01T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [g1, g2, g3],
    )

    const result = aggregateTeamTendencies(
      [histSeries],
      TEAM_ALPHA.id,
      '2026-10-01T12:00:00Z',
    )

    expect(result.draftGameCount).toBe(3)

    // BanOnlyChamp was banned by TEAM_ALPHA twice and never picked -> ONLY in theirBans, NOT in rows
    expect(result.rows.map((r) => r.championName)).not.toContain('BanOnlyChamp')

    const ashblade = result.rows.find((r) => r.championName === 'Ashblade')!
    // Picked 3 times (seq 7, 10, 17 -> 2/3 in 1st phase -> '1st phase'), banned 0 by TEAM_ALPHA -> 3/3 = 100%
    expect(ashblade.presencePct).toBe(100)
    expect(ashblade.pickPhase).toBe('1st phase')

    const bramble = result.rows.find((r) => r.championName === 'Bramble')!
    // Picked 2 times (seq 18, 19 -> 2/2 in 2nd phase -> '2nd phase'), banned 1 time by TEAM_ALPHA -> (2+1)/3 = 100%
    expect(bramble.presencePct).toBe(100)
    expect(bramble.pickPhase).toBe('2nd phase')

    const cinderwing = result.rows.find((r) => r.championName === 'Cinderwing')!
    // Picked 1 time (seq 12 -> 1st phase), banned 0 by TEAM_ALPHA -> 1/3 = 33%
    expect(cinderwing.presencePct).toBe(33)
    expect(cinderwing.pickPhase).toBe('1st phase')

    expect(
      result.theirBans.map((b) => ({ name: b.championName, count: b.banCount })),
    ).toEqual([
      { name: 'BanOnlyChamp', count: 2 },
      { name: 'Bramble', count: 1 },
    ])

    expect(
      result.bannedAgainstThem.map((b) => ({
        name: b.championName,
        count: b.banCount,
      })),
    ).toEqual([
      { name: 'OppBanChamp', count: 2 },
      { name: 'Ashblade', count: 1 },
    ])
  })
})

describe('player role inference and Current roster only filter', () => {
  function makePlayerGame(
    gameNumber: number,
    winnerTeamId: string,
    alphaRoster: readonly { champion: string; playerId: string }[],
    betaRoster: readonly { champion: string; playerId: string }[],
    draftActions?: ImportedGame['draftActions'],
  ): ImportedGame {
    return {
      gameNumber,
      finished: true,
      winnerTeamId,
      picksByTeamId: {
        [TEAM_ALPHA.id]: alphaRoster.map((e) => e.champion),
        [TEAM_BETA.id]: betaRoster.map((e) => e.champion),
      },
      playerPicksByTeamId: {
        [TEAM_ALPHA.id]: alphaRoster,
        [TEAM_BETA.id]: betaRoster,
      },
      ...(draftActions !== undefined ? { draftActions } : {}),
    }
  }

  it('infers a player majority role (>=5 games and >=60%), falls back under 5 games or under 60%, and marks Top+Mid picks as Flex', () => {
    // Player p-top: 5 games (4 Ornn [Top], 1 Ahri [Mid] = 80% Top -> inferred Top)
    // Player p-mid: 5 games (3 Orianna [Mid], 1 Ornn [Top], 1 Jinx [Bot] = 60% Mid -> inferred Mid)
    // Player p-short: 4 games (4 Vi [Jungle] -> <5 games -> NOT inferred -> approx fallback)
    // Player p-split: 5 games (2 Ornn [Top], 2 Ahri [Mid], 1 Jinx [Bot] -> max 40% < 60% -> NOT inferred -> approx fallback)
    const histGames: ImportedGame[] = [
      makePlayerGame(
        1,
        TEAM_ALPHA.id,
        [
          { champion: 'Ornn', playerId: 'p-top' },
          { champion: 'Orianna', playerId: 'p-mid' },
          { champion: 'Vi', playerId: 'p-short' },
          { champion: 'Ornn', playerId: 'p-split' },
        ],
        [{ champion: 'Jinx', playerId: 'p-opp' }],
      ),
      makePlayerGame(
        2,
        TEAM_ALPHA.id,
        [
          { champion: 'Ornn', playerId: 'p-top' },
          { champion: 'Orianna', playerId: 'p-mid' },
          { champion: 'Vi', playerId: 'p-short' },
          { champion: 'Ornn', playerId: 'p-split' },
        ],
        [{ champion: 'Jinx', playerId: 'p-opp' }],
      ),
      makePlayerGame(
        3,
        TEAM_ALPHA.id,
        [
          { champion: 'Ornn', playerId: 'p-top' },
          { champion: 'Orianna', playerId: 'p-mid' },
          { champion: 'Vi', playerId: 'p-short' },
          { champion: 'Ahri', playerId: 'p-split' },
        ],
        [{ champion: 'Jinx', playerId: 'p-opp' }],
      ),
      makePlayerGame(
        4,
        TEAM_BETA.id,
        [
          { champion: 'Ornn', playerId: 'p-top' },
          { champion: 'Ornn', playerId: 'p-mid' }, // Top laner and Mid laner both picked Ornn -> Flex!
          { champion: 'Vi', playerId: 'p-short' },
          { champion: 'Ahri', playerId: 'p-split' },
        ],
        [{ champion: 'Jinx', playerId: 'p-opp' }],
      ),
      makePlayerGame(
        5,
        TEAM_BETA.id,
        [
          { champion: 'Ahri', playerId: 'p-top' }, // Top laner picks Ahri
          { champion: 'Jinx', playerId: 'p-mid' },
          { champion: 'Nautilus', playerId: 'p-split' },
        ],
        [{ champion: 'Jinx', playerId: 'p-opp' }],
      ),
    ]

    const series = makeSeries('s-inferred', '2026-08-01T12:00:00Z', [TEAM_ALPHA, TEAM_BETA], histGames)

    const inferred = inferPlayerRoles([series])
    expect(inferred.get('p-top')).toBe('Top')
    expect(inferred.get('p-mid')).toBe('Mid')
    expect(inferred.has('p-short')).toBe(false)
    expect(inferred.has('p-split')).toBe(false)

    // Test a clean window where only p-top and p-mid pick Syndra (pure Mid in champion map, but picked by Top and Mid players!)
    const flexGame1 = makePlayerGame(
      1,
      TEAM_ALPHA.id,
      [
        { champion: 'Syndra', playerId: 'p-top' },
        { champion: 'Vi', playerId: 'p-short' }, // <5 games -> approx fallback
      ],
      [{ champion: 'Jinx', playerId: 'p-opp' }],
    )
    const flexGame2 = makePlayerGame(
      2,
      TEAM_ALPHA.id,
      [
        { champion: 'Syndra', playerId: 'p-mid' },
        { champion: 'Nautilus', playerId: 'p-split' }, // <60% -> approx fallback
      ],
      [{ champion: 'Jinx', playerId: 'p-opp' }],
    )
    const flexSeries = makeSeries('s-flex', '2026-09-10T12:00:00Z', [TEAM_ALPHA, TEAM_BETA], [flexGame1, flexGame2])

    const agg = aggregateTeamTendencies(
      [series, flexSeries],
      TEAM_ALPHA.id,
      '2026-10-01T12:00:00Z',
      { window: 'last-3-months', playerRoles: inferred },
    )
    // Actually filter just flexSeries with a tighter date window so only flexGame1 & flexGame2 count
    const aggFlexOnly = aggregateTeamTendencies(
      [flexSeries],
      TEAM_ALPHA.id,
      '2026-10-01T12:00:00Z',
      { playerRoles: inferred },
    )

    const syndraRow = aggFlexOnly.rows.find((r) => r.championName === 'Syndra')!
    expect(syndraRow.roles).toEqual(['Top', 'Mid'])
    expect(syndraRow.roleSource).toBe('inferred')
    expect(formatRowRolesLabel(syndraRow.roles, syndraRow.roleSource)).toBe(
      'Top · Mid',
    )

    // Filtering by pickRole counts only picks attributed to that role while keeping team gameCount
    const aggTopOnly = aggregateTeamTendencies(
      [flexSeries],
      TEAM_ALPHA.id,
      '2026-10-01T12:00:00Z',
      { playerRoles: inferred, pickRole: 'Top' },
    )
    expect(aggTopOnly.gameCount).toBe(2)
    expect(aggTopOnly.rows.map((r) => [r.championName, r.games])).toEqual([
      ['Syndra', 1],
    ])

    const aggMidOnly = aggregateTeamTendencies(
      [flexSeries],
      TEAM_ALPHA.id,
      '2026-10-01T12:00:00Z',
      { playerRoles: inferred, pickRole: 'Mid' },
    )
    expect(aggMidOnly.rows.map((r) => [r.championName, r.games])).toEqual([
      ['Syndra', 1],
    ])

    const viRow = aggFlexOnly.rows.find((r) => r.championName === 'Vi')!
    expect(viRow.roles).toEqual(['Jungle'])
    expect(viRow.roleSource).toBe('approx')
    expect(formatRowRolesLabel(viRow.roles, viRow.roleSource)).toBe(
      'Jungle (approx.)',
    )

    const nautRow = aggFlexOnly.rows.find((r) => r.championName === 'Nautilus')!
    expect(nautRow.roles).toEqual(['Support'])
    expect(nautRow.roleSource).toBe('approx')

    expect(agg.gameCount).toBe(7)
  })

  it('filters by 3-of-5 starting players and updates picks, bans, presence, baseline, and sample line together', () => {
    const selected = makeSeries(
      's-cur',
      '2026-10-10T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makePlayerGame(
          1,
          TEAM_ALPHA.id,
          [
            { champion: 'Ornn', playerId: 'p1' },
            { champion: 'Vi', playerId: 'p2' },
            { champion: 'Ahri', playerId: 'p3' },
            { champion: 'Jinx', playerId: 'p4' },
            { champion: 'Nautilus', playerId: 'p5' },
          ],
          [{ champion: 'Gnar', playerId: 'q1' }],
        ),
      ],
    )

    const startingIds = getStartingPlayerIdsForTeam(selected, TEAM_ALPHA.id)
    expect(startingIds).toEqual(['p1', 'p2', 'p3', 'p4', 'p5'])

    // Game with 3 current players (p1, p2, p3 + 2 old players) -> INCLUDED
    const game3Shared = makePlayerGame(
      1,
      TEAM_ALPHA.id,
      [
        { champion: 'Ornn', playerId: 'p1' },
        { champion: 'Vi', playerId: 'p2' },
        { champion: 'Ahri', playerId: 'p3' },
        { champion: 'Ezreal', playerId: 'old4' },
        { champion: 'Rakan', playerId: 'old5' },
      ],
      [{ champion: 'Gnar', playerId: 'q1' }],
      [
        { sequence: 1, teamId: TEAM_ALPHA.id, action: 'ban', champion: 'CurrentBan' },
        { sequence: 2, teamId: TEAM_BETA.id, action: 'ban', champion: 'OppCurrentBan' },
        { sequence: 7, teamId: TEAM_ALPHA.id, action: 'pick', champion: 'Ornn' },
      ],
    )
    // Game with only 2 current players (p1, p2 + 3 old players) -> EXCLUDED
    const game2Shared = makePlayerGame(
      1,
      TEAM_BETA.id,
      [
        { champion: 'Gnar', playerId: 'p1' },
        { champion: 'Lee Sin', playerId: 'p2' },
        { champion: 'Azir', playerId: 'old3' },
        { champion: 'Varus', playerId: 'old4' },
        { champion: 'Alistar', playerId: 'old5' },
      ],
      [{ champion: 'Ornn', playerId: 'q1' }],
      [
        { sequence: 1, teamId: TEAM_ALPHA.id, action: 'ban', champion: 'OldRosterBan' },
        { sequence: 2, teamId: TEAM_BETA.id, action: 'ban', champion: 'OppOldBan' },
        { sequence: 7, teamId: TEAM_ALPHA.id, action: 'pick', champion: 'Gnar' },
      ],
    )

    expect(matchesCurrentRoster(game3Shared, TEAM_ALPHA.id, startingIds)).toBe(true)
    expect(matchesCurrentRoster(game2Shared, TEAM_ALPHA.id, startingIds)).toBe(false)

    const sOld = makeSeries('s-old', '2026-03-01T12:00:00Z', [TEAM_ALPHA, TEAM_BETA], [game2Shared])
    const sRecent = makeSeries('s-rec', '2026-09-15T12:00:00Z', [TEAM_ALPHA, TEAM_BETA], [game3Shared])

    const allRoster = aggregateTeamTendencies(
      [sOld, sRecent, selected],
      TEAM_ALPHA.id,
      selected.scheduledStart,
    )
    expect(allRoster.gameCount).toBe(2)
    expect(allRoster.teamWins).toBe(1)
    expect(allRoster.draftGameCount).toBe(2)
    expect(allRoster.theirBans.map((b) => b.championName)).toEqual([
      'CurrentBan',
      'OldRosterBan',
    ])

    const currentOnly = aggregateTeamTendencies(
      [sOld, sRecent, selected],
      TEAM_ALPHA.id,
      selected.scheduledStart,
      { currentRosterOnly: true, startingPlayerIds: startingIds },
    )
    expect(currentOnly.gameCount).toBe(1)
    expect(currentOnly.teamWins).toBe(1)
    expect(currentOnly.draftGameCount).toBe(1)
    expect(formatTendencySampleLine(currentOnly.gameCount, currentOnly.dateRange)).toBe(
      'Based on 1 game, 15 Sept 2026',
    )
    expect(formatTeamBaseline(currentOnly.gameCount, currentOnly.teamWins)).toBe(
      'Overall 1–0 · 100%',
    )
    expect(currentOnly.rows.map((r) => r.championName)).toEqual([
      'Ahri',
      'Ezreal',
      'Ornn',
      'Rakan',
      'Vi',
    ])
    expect(currentOnly.rows.find((r) => r.championName === 'Ornn')?.presencePct).toBe(100)
    expect(currentOnly.theirBans.map((b) => b.championName)).toEqual(['CurrentBan'])
    expect(currentOnly.bannedAgainstThem.map((b) => b.championName)).toEqual([
      'OppCurrentBan',
    ])
  })

  it('supports fresh-series rules: no cutoff, numerically latest patch (and latest 3), most recent roster, and planner-series locks', () => {
    const s1 = makeSeries(
      'fresh-1',
      '2026-07-01T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        {
          ...makeGame(
            1,
            TEAM_ALPHA.id,
            { [TEAM_ALPHA.id]: ['Ashblade'] },
            true,
            '14.7',
          ),
          playerPicksByTeamId: {
            [TEAM_ALPHA.id]: [
              { champion: 'Ashblade', playerId: 'old-1' },
              { champion: 'Bramble', playerId: 'old-2' },
              { champion: 'Cinder', playerId: 'old-3' },
              { champion: 'Drift', playerId: 'old-4' },
              { champion: 'Ember', playerId: 'old-5' },
            ],
          },
        },
      ],
    )
    const s2 = makeSeries(
      'fresh-2',
      '2026-08-01T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        {
          ...makeGame(
            1,
            TEAM_ALPHA.id,
            { [TEAM_ALPHA.id]: ['Ashblade'] },
            true,
            '14.8',
          ),
          playerPicksByTeamId: {
            [TEAM_ALPHA.id]: [
              { champion: 'Ashblade', playerId: 'cur-1' },
              { champion: 'Bramble', playerId: 'cur-2' },
              { champion: 'Cinder', playerId: 'cur-3' },
              { champion: 'Drift', playerId: 'old-4' },
              { champion: 'Ember', playerId: 'old-5' },
            ],
          },
        },
      ],
    )
    const s3 = makeSeries(
      'fresh-3',
      '2026-09-01T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        makeGame(1, TEAM_BETA.id, { [TEAM_ALPHA.id]: ['Bramble'] }, true, '14.9'),
      ],
    )
    const s4 = makeSeries(
      'fresh-4',
      '2026-10-05T12:00:00Z',
      [TEAM_ALPHA, TEAM_BETA],
      [
        {
          ...makeGame(
            1,
            TEAM_ALPHA.id,
            { [TEAM_ALPHA.id]: ['Cinder'] },
            true,
            '14.10',
          ),
          playerPicksByTeamId: {
            [TEAM_ALPHA.id]: [
              { champion: 'Cinder', playerId: 'cur-1' },
              { champion: 'Bramble', playerId: 'cur-2' },
              { champion: 'Ashblade', playerId: 'cur-3' },
              { champion: 'Drift', playerId: 'cur-4' },
              { champion: 'Ember', playerId: 'cur-5' },
            ],
          },
        },
      ],
    )
    const all = [s1, s2, s3, s4]

    // Latest patch sorts numerically (14.10 > 14.9) and latest date matches s4
    expect(getLatestPatchInDataset(all)).toBe('14.10')
    expect(getLatestDateMsInDataset(all)).toBe(
      Date.parse('2026-10-05T12:00:00Z'),
    )

    // No cutoff -> all 4 games count
    const allGames = aggregateTeamTendencies(all, TEAM_ALPHA.id, null, {
      window: 'all',
    })
    expect(allGames.gameCount).toBe(4)

    // Same patch (latest = 14.10) -> only s4 counts
    const samePatch = aggregateTeamTendencies(all, TEAM_ALPHA.id, null, {
      window: 'same-patch',
      selectedPatch: '14.10',
    })
    expect(samePatch.gameCount).toBe(1)
    expect(samePatch.rows.map((r) => r.championName)).toEqual(['Cinder'])

    // Last 3 patches -> 14.10, 14.9, 14.8 (excludes 14.7)
    const last3 = aggregateTeamTendencies(all, TEAM_ALPHA.id, null, {
      window: 'last-3-patches',
      selectedPatch: '14.10',
    })
    expect(last3.gameCount).toBe(3)

    // Most recent roster -> cur-1..cur-5 from s4; matches s4 (5/5) and s2 (3/5), excludes s1 (0/5) and s3 (no player IDs)
    const recentRoster = getMostRecentRosterForTeam(all, TEAM_ALPHA.id)
    expect(recentRoster).toEqual(['cur-1', 'cur-2', 'cur-3', 'cur-4', 'cur-5'])
    const rosterFiltered = aggregateTeamTendencies(all, TEAM_ALPHA.id, null, {
      window: 'all',
      currentRosterOnly: true,
      startingPlayerIds: recentRoster,
    })
    expect(rosterFiltered.gameCount).toBe(2)

    // Planner-series availability locks via engine rule
    let plannerSeries = createSeries(3, 'My Hawks', 'My Harbor')
    const rec = recordGame(plannerSeries, {
      gameNumber: 1,
      picks: {
        team1: ['Ashblade', 'Bramble', 'Cinder', 'Drift', 'Ember'],
        team2: ['Frost', 'Gale', 'Hollow', 'Iron', 'Jade'],
      },
      winner: 'team1',
    })
    expect(rec.ok).toBe(true)
    if (rec.ok) {
      plannerSeries = rec.value
    }
    const locks = getLockInfoByChampionForSeries(plannerSeries)
    expect(locks.size).toBe(10)
    expect(locks.get('Ashblade')).toEqual({
      gameNumber: 1,
      pickedByTeamId: 'team1',
      pickedByTeamName: 'My Hawks',
    })
    expect(locks.get('Frost')).toEqual({
      gameNumber: 1,
      pickedByTeamId: 'team2',
      pickedByTeamName: 'My Harbor',
    })
  })
})
