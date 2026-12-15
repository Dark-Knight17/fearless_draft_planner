import { describe, expect, it } from 'vitest'
import type { Champion } from '../data/championParser'
import { createChampionNameResolver } from '../data/championResolver'
import type { ImportedGame, ImportedSeries, ImportedTeam } from '../data/seriesImport'
import { getVsTeamDelta } from '../data/teamTendencies'
import {
  buildPickerTeamTendencies,
  formatPickerDeltaDisplay,
  formatPickerStatsSrText,
  formatPickerStatsSummary,
  formatPickerStatsSummarySegments,
  formatPlayedGroupHeading,
  formatUnplayedGroupHeading,
  getOpponentGamesByChampionId,
  sortPickerChampions,
  splitPickerChampionEntries,
} from './poolScouting'
import { buildLinkedScoutingContext } from './scoutingFilter'

const TEAM_1: ImportedTeam = { id: 'team-ch', name: 'Cinder Hawks' }
const TEAM_2: ImportedTeam = { id: 'team-gh', name: 'Glass Harbor' }

const CATALOG: readonly Champion[] = [
  { id: 'Rumble', name: 'Rumble', iconUrl: 'https://example.test/Rumble.png', tags: ['Fighter'] },
  { id: 'Ornn', name: 'Ornn', iconUrl: 'https://example.test/Ornn.png', tags: ['Tank'] },
  { id: 'Vi', name: 'Vi', iconUrl: 'https://example.test/Vi.png', tags: ['Fighter'] },
  { id: 'Ahri', name: 'Ahri', iconUrl: 'https://example.test/Ahri.png', tags: ['Mage'] },
  { id: 'Jinx', name: 'Jinx', iconUrl: 'https://example.test/Jinx.png', tags: ['Marksman'] },
  { id: 'Nautilus', name: 'Nautilus', iconUrl: 'https://example.test/Nautilus.png', tags: ['Tank'] },
  { id: 'Zed', name: 'Zed', iconUrl: 'https://example.test/Zed.png', tags: ['Assassin'] },
]
const CHAMPIONS_BY_ID = new Map(CATALOG.map((c) => [c.id, c]))
const RESOLVER = createChampionNameResolver(CATALOG)

function makeGame(
  gameNumber: number,
  winnerTeamId: string,
  t1Picks: readonly { champion: string; playerId: string }[],
  t2Picks: readonly { champion: string; playerId: string }[],
  patch: string,
): ImportedGame {
  return {
    gameNumber,
    finished: true,
    winnerTeamId,
    picksByTeamId: {
      [TEAM_1.id]: t1Picks.map((p) => p.champion),
      [TEAM_2.id]: t2Picks.map((p) => p.champion),
    },
    playerPicksByTeamId: {
      [TEAM_1.id]: t1Picks,
      [TEAM_2.id]: t2Picks,
    },
    patch,
  }
}

function makeSeries(
  id: string,
  scheduledStart: string,
  games: readonly ImportedGame[],
): ImportedSeries {
  return {
    id,
    event: 'Lantern Cup',
    stage: 'Playoffs',
    scheduledStart,
    teamsLabel: `${TEAM_1.name} vs ${TEAM_2.name}`,
    teams: [TEAM_1, TEAM_2],
    games,
    validGameCount: games.length,
  }
}

describe('poolScouting helpers', () => {
  it('formats picker stats summary without Stats prefix, with Last 3 visible and Last 3 patches sr-only', () => {
    expect(
      formatPickerStatsSummary({
        window: 'same-patch',
        windowMode: 'patch',
        currentRosterActive: true,
        roleScope: 'cell-role',
        cellRole: 'Top',
      }),
    ).toBe('Same patch · Current roster · Top')

    expect(
      formatPickerStatsSummary({
        window: 'last-3-patches',
        windowMode: 'patch',
        currentRosterActive: true,
        roleScope: 'cell-role',
        cellRole: 'Mid',
      }),
    ).toBe('Last 3 · Current roster · Mid')

    expect(
      formatPickerStatsSummarySegments({
        window: 'last-3-patches',
        windowMode: 'patch',
        currentRosterActive: true,
        roleScope: 'all-roles',
        cellRole: 'Top',
      }),
    ).toEqual([
      { text: 'Last 3', srText: 'Last 3 patches' },
      { text: 'Current roster' },
      { text: 'All roles' },
    ])

    expect(
      formatPickerStatsSummary({
        window: 'all',
        windowMode: 'patch',
        currentRosterActive: false,
        roleScope: 'all-roles',
        cellRole: 'Top',
      }),
    ).toBe('All patches · All roles')

    // Example from spec: Rumble, 13 games, 6 wins 7 losses, 11 points above team average (46.15% vs 35%)
    const delta = getVsTeamDelta(13, 6, 100, 35)
    expect(delta?.display).toBe('+11')
    expect(formatPickerDeltaDisplay(delta!)).toBe('+11 pts')
    expect(formatPickerDeltaDisplay(getVsTeamDelta(10, 4, 100, 44)!)).toBe(
      '−4 pts',
    )
    expect(formatPickerDeltaDisplay(getVsTeamDelta(10, 5, 100, 50)!)).toBe('±0')
    expect(formatPlayedGroupHeading('cell-role', 'Top')).toBe(
      'Recorded games in Top',
    )
    expect(formatUnplayedGroupHeading('cell-role', 'Top')).toBe(
      'No recorded games in Top',
    )
    expect(formatPlayedGroupHeading('all-roles', 'Top')).toBe(
      'Recorded games in this window',
    )
    expect(formatUnplayedGroupHeading('all-roles', 'Top')).toBe(
      'No recorded games in this window',
    )
    expect(
      formatPickerStatsSrText(
        {
          championKey: 'Rumble',
          championId: 'Rumble',
          championName: 'Rumble',
          games: 13,
          wins: 6,
          lastPlayedIso: '2026-09-01T00:00:00.000Z',
          lastPlayedMs: Date.parse('2026-09-01T00:00:00Z'),
          roles: ['Top'],
          roleSource: 'inferred',
          presencePct: null,
          pickPhase: null,
        },
        delta,
      ),
    ).toBe(', 13 games, 6 wins 7 losses, 11 points above team average')
  })

  it('counts role-scoped picks, widens with All roles, respects shared window, and sorts with <5 and zero-game rows', () => {
    // Build 8 earlier games for TEAM_1 (p-top is Top, p-mid is Mid):
    // Patch 14.9 (5 games): Rumble picked by p-top 5 times (4-1 = 80%), Ahri by p-mid 5 times
    // Patch 14.10 (3 games): Ornn picked by p-top 3 times (3-0 = 100%, <5 games), Gragas picked by p-top 2 times and by p-mid 1 time
    const p14_9Games = Array.from({ length: 5 }, (_, i) =>
      makeGame(
        i + 1,
        i < 4 ? TEAM_1.id : TEAM_2.id,
        [
          { champion: 'Rumble', playerId: 'p-top' },
          { champion: 'Ahri', playerId: 'p-mid' },
          { champion: 'Jinx', playerId: 'p-bot' },
          { champion: 'Nautilus', playerId: 'p-sup' },
          { champion: 'Vi', playerId: 'p-jg' },
        ],
        [
          { champion: 'Ornn', playerId: 'q-top' },
          { champion: 'Ahri', playerId: 'q-mid' },
          { champion: 'Jinx', playerId: 'q-bot' },
          { champion: 'Nautilus', playerId: 'q-sup' },
          { champion: 'Vi', playerId: 'q-jg' },
        ],
        '14.9',
      ),
    )

    const p14_10Games = [
      makeGame(
        1,
        TEAM_1.id,
        [
          { champion: 'Ornn', playerId: 'p-top' },
          { champion: 'Ahri', playerId: 'p-mid' },
          { champion: 'Jinx', playerId: 'p-bot' },
          { champion: 'Nautilus', playerId: 'p-sup' },
          { champion: 'Vi', playerId: 'p-jg' },
        ],
        [
          { champion: 'Rumble', playerId: 'q-top' },
          { champion: 'Ahri', playerId: 'q-mid' },
          { champion: 'Jinx', playerId: 'q-bot' },
          { champion: 'Nautilus', playerId: 'q-sup' },
          { champion: 'Vi', playerId: 'q-jg' },
        ],
        '14.10',
      ),
      makeGame(
        2,
        TEAM_1.id,
        [
          { champion: 'Ornn', playerId: 'p-top' },
          { champion: 'Zed', playerId: 'p-mid' },
          { champion: 'Jinx', playerId: 'p-bot' },
          { champion: 'Nautilus', playerId: 'p-sup' },
          { champion: 'Rumble', playerId: 'p-jg' },
        ],
        [
          { champion: 'Rumble', playerId: 'q-top' },
          { champion: 'Ahri', playerId: 'q-mid' },
          { champion: 'Jinx', playerId: 'q-bot' },
          { champion: 'Nautilus', playerId: 'q-sup' },
          { champion: 'Vi', playerId: 'q-jg' },
        ],
        '14.10',
      ),
      makeGame(
        3,
        TEAM_1.id,
        [
          { champion: 'Ornn', playerId: 'p-top' },
          { champion: 'Ahri', playerId: 'p-mid' },
          { champion: 'Jinx', playerId: 'p-bot' },
          { champion: 'Nautilus', playerId: 'p-sup' },
          { champion: 'Vi', playerId: 'p-jg' },
        ],
        [
          { champion: 'Rumble', playerId: 'q-top' },
          { champion: 'Ahri', playerId: 'q-mid' },
          { champion: 'Jinx', playerId: 'q-bot' },
          { champion: 'Nautilus', playerId: 'q-sup' },
          { champion: 'Vi', playerId: 'q-jg' },
        ],
        '14.10',
      ),
    ]

    const s1 = makeSeries('s1', '2026-08-01T12:00:00Z', p14_9Games)
    const s2 = makeSeries('s2', '2026-09-15T12:00:00Z', p14_10Games)
    const forked = makeSeries('s-fork', '2026-10-10T12:00:00Z', [
      makeGame(
        1,
        TEAM_1.id,
        [
          { champion: 'Ornn', playerId: 'p-top' },
          { champion: 'Ahri', playerId: 'p-mid' },
          { champion: 'Jinx', playerId: 'p-bot' },
          { champion: 'Nautilus', playerId: 'p-sup' },
          { champion: 'Vi', playerId: 'p-jg' },
        ],
        [
          { champion: 'Ornn', playerId: 'q-top' },
          { champion: 'Ahri', playerId: 'q-mid' },
          { champion: 'Jinx', playerId: 'q-bot' },
          { champion: 'Nautilus', playerId: 'q-sup' },
          { champion: 'Vi', playerId: 'q-jg' },
        ],
        '14.10',
      ),
    ])

    const allSeries = [s1, s2, forked]
    const ctx = buildLinkedScoutingContext(allSeries, forked, {
      resolver: RESOLVER,
      championsById: CHAMPIONS_BY_ID,
    })!

    // Cell role Top, All patches: p-top picked Rumble (5 games) and Ornn (3 games)
    const topAll = buildPickerTeamTendencies(
      ctx,
      'team1',
      { window: 'all', currentRosterOnly: false },
      'cell-role',
      'Top',
      CHAMPIONS_BY_ID,
    )!
    expect(topAll.rows.map((r) => [r.championId, r.games])).toEqual([
      ['Rumble', 5],
      ['Ornn', 3],
    ])

    // All roles widens the count (includes Rumble played once by p-jg -> 6 games, plus Ahri, Gragas, Jinx, Nautilus)
    const allRolesAll = buildPickerTeamTendencies(
      ctx,
      'team1',
      { window: 'all', currentRosterOnly: false },
      'all-roles',
      'Top',
      CHAMPIONS_BY_ID,
    )!
    expect(allRolesAll.rows.find((r) => r.championId === 'Rumble')?.games).toBe(
      6,
    )
    expect(allRolesAll.rows.find((r) => r.championId === 'Ahri')?.games).toBe(7)

    // Shared window "same-patch" (14.10): only Ornn (3 games) in Top!
    const topSamePatch = buildPickerTeamTendencies(
      ctx,
      'team1',
      { window: 'same-patch', currentRosterOnly: false },
      'cell-role',
      'Top',
      CHAMPIONS_BY_ID,
    )!
    expect(topSamePatch.rows.map((r) => [r.championId, r.games])).toEqual([
      ['Ornn', 3],
    ])

    // Sorting: Win rate puts Rumble (5 games, 80%) ahead of Ornn (3 games, 100%, <5 games), and zero-game champs last A-Z
    const byWinRate = sortPickerChampions(CATALOG, topAll, 'win-rate')
    expect(byWinRate.map((e) => e.champion.id)).toEqual([
      'Rumble',
      'Ornn',
      'Ahri',
      'Jinx',
      'Nautilus',
      'Vi',
      'Zed',
    ])
    expect(byWinRate[2]?.stat).toBeNull()

    // Sorting by Name keeps non-zero champs sorted A-Z first, then zero-game champs sorted A-Z at the end
    const byName = sortPickerChampions(CATALOG, topAll, 'name')
    expect(byName.map((e) => e.champion.id)).toEqual([
      'Ornn',
      'Rumble',
      'Ahri',
      'Jinx',
      'Nautilus',
      'Vi',
      'Zed',
    ])
    const splitByName = splitPickerChampionEntries(byName)
    expect(splitByName.played.map((e) => e.champion.id)).toEqual([
      'Ornn',
      'Rumble',
    ])
    expect(splitByName.unplayed.map((e) => e.champion.id)).toEqual([
      'Ahri',
      'Jinx',
      'Nautilus',
      'Vi',
      'Zed',
    ])

    // Opponent tags for team1 (looks at team2):
    // In patch 14.10 (3 games): team2 picked Rumble 3 times -> tagged (3 games).
    // In patch 14.9+14.10 (all): team2 picked Ornn 5 times, Rumble 3 times.
    // Test exact 3 vs 2 boundary: drop 1 game from 14.10 -> Rumble is 2 games -> NOT tagged!
    const oppSamePatch = getOpponentGamesByChampionId(
      ctx,
      'team1',
      { window: 'same-patch', currentRosterOnly: false },
      CHAMPIONS_BY_ID,
    )
    expect(oppSamePatch.get('Rumble')).toBe(3)
    expect(oppSamePatch.has('Ornn')).toBe(false)

    // With only 2 games of Rumble for team2 -> Rumble not tagged
    const twoGameSeries = makeSeries('s2-short', '2026-09-15T12:00:00Z', p14_10Games.slice(0, 2))
    const shortCtx = buildLinkedScoutingContext([s1, twoGameSeries, forked], forked, {
      resolver: RESOLVER,
      championsById: CHAMPIONS_BY_ID,
    })!
    const oppShort = getOpponentGamesByChampionId(
      shortCtx,
      'team1',
      { window: 'same-patch', currentRosterOnly: false },
      CHAMPIONS_BY_ID,
    )
    expect(oppShort.has('Rumble')).toBe(false)

    // Unlinked -> empty map
    expect(
      getOpponentGamesByChampionId(
        null,
        'team1',
        { window: 'all', currentRosterOnly: false },
        CHAMPIONS_BY_ID,
      ).size,
    ).toBe(0)
  })
})
