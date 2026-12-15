import { describe, expect, it } from 'vitest'
import type { ImportedSeries, ImportedTeam } from '../data/seriesImport'
import {
  buildLinkedScoutingContext,
  buildSeriesScoutingContext,
  DEFAULT_SCOUTING_FILTER,
  resolveEffectiveScoutingWindow,
  scoutingFilterReducer,
} from './scoutingFilter'

const TEAM_1: ImportedTeam = { id: 'team-ch', name: 'Cinder Hawks' }
const TEAM_2: ImportedTeam = { id: 'team-gh', name: 'Glass Harbor' }

function makeSeries(
  id: string,
  scheduledStart: string,
  patch?: string,
): ImportedSeries {
  return {
    id,
    event: 'Lantern Cup',
    stage: 'Playoffs',
    scheduledStart,
    teamsLabel: `${TEAM_1.name} vs ${TEAM_2.name}`,
    teams: [TEAM_1, TEAM_2],
    games: [
      {
        gameNumber: 1,
        finished: true,
        winnerTeamId: TEAM_1.id,
        picksByTeamId: {
          [TEAM_1.id]: ['Ornn', 'Vi', 'Ahri', 'Jinx', 'Nautilus'],
          [TEAM_2.id]: ['Sion', 'Sejuani', 'Orianna', 'Varus', 'Rakan'],
        },
        playerPicksByTeamId: {
          [TEAM_1.id]: [
            { champion: 'Ornn', playerId: 'p1' },
            { champion: 'Vi', playerId: 'p2' },
            { champion: 'Ahri', playerId: 'p3' },
            { champion: 'Jinx', playerId: 'p4' },
            { champion: 'Nautilus', playerId: 'p5' },
          ],
          [TEAM_2.id]: [
            { champion: 'Sion', playerId: 'q1' },
            { champion: 'Sejuani', playerId: 'q2' },
            { champion: 'Orianna', playerId: 'q3' },
            { champion: 'Varus', playerId: 'q4' },
            { champion: 'Rakan', playerId: 'q5' },
          ],
        },
        ...(patch !== undefined ? { patch } : {}),
      },
    ],
    validGameCount: 1,
  }
}

describe('scoutingFilterReducer and resolveEffectiveScoutingWindow', () => {
  it('updates shared window and currentRosterOnly state immutably', () => {
    expect(DEFAULT_SCOUTING_FILTER).toEqual({
      window: 'all',
      currentRosterOnly: false,
    })

    const nextWindow = scoutingFilterReducer(DEFAULT_SCOUTING_FILTER, {
      type: 'setWindow',
      window: 'same-patch',
    })
    expect(nextWindow).toEqual({
      window: 'same-patch',
      currentRosterOnly: false,
    })

    const toggled = scoutingFilterReducer(nextWindow, {
      type: 'toggleCurrentRosterOnly',
    })
    expect(toggled).toEqual({
      window: 'same-patch',
      currentRosterOnly: true,
    })

    const explicitFalse = scoutingFilterReducer(toggled, {
      type: 'setCurrentRosterOnly',
      currentRosterOnly: false,
    })
    expect(explicitFalse).toEqual({
      window: 'same-patch',
      currentRosterOnly: false,
    })
  })

  it('resolves windows against patch vs date mode cleanly', () => {
    expect(resolveEffectiveScoutingWindow('same-patch', 'patch')).toBe(
      'same-patch',
    )
    expect(resolveEffectiveScoutingWindow('last-3-patches', 'patch')).toBe(
      'last-3-patches',
    )
    expect(resolveEffectiveScoutingWindow('last-3-months', 'patch')).toBe('all')

    expect(resolveEffectiveScoutingWindow('last-3-months', 'date')).toBe(
      'last-3-months',
    )
    expect(resolveEffectiveScoutingWindow('same-patch', 'date')).toBe('all')
  })
})

describe('buildLinkedScoutingContext', () => {
  it('returns null when unlinked or when loaded data is cleared', () => {
    const forked = makeSeries('s-fork', '2026-10-10T17:00:00Z', '14.10')
    expect(
      buildLinkedScoutingContext([forked], null, {
        resolver: null,
        championsById: new Map(),
      }),
    ).toBeNull()
    expect(
      buildLinkedScoutingContext([], forked, {
        resolver: null,
        championsById: new Map(),
      }),
    ).toBeNull()
  })

  it('builds in-memory linked team IDs, cutoff, patch, and Game 1 starters when linked', () => {
    const earlier = makeSeries('s-hist', '2026-09-01T17:00:00Z', '14.9')
    const forked = makeSeries('s-fork', '2026-10-10T17:00:00Z', '14.10')

    const ctx = buildLinkedScoutingContext([earlier, forked], forked, {
      resolver: null,
      championsById: new Map(),
    })

    expect(ctx).not.toBeNull()
    expect(ctx?.mode).toBe('forked')
    expect(ctx?.teams.team1).toMatchObject({
      status: 'ready',
      teamId: TEAM_1.id,
      startingPlayerIds: ['p1', 'p2', 'p3', 'p4', 'p5'],
    })
    expect(ctx?.teams.team2).toMatchObject({
      status: 'ready',
      teamId: TEAM_2.id,
      startingPlayerIds: ['q1', 'q2', 'q3', 'q4', 'q5'],
    })
    expect(ctx?.cutoffMs).toBe(Date.parse('2026-10-10T17:00:00Z'))
    expect(ctx?.selectedPatch).toBe('14.10')
    expect(ctx?.windowMode).toBe('patch')
  })

  it('builds fresh-series context with no cutoff, latest numeric patch, most recent roster, and partial/no-data/not-found resolutions', () => {
    const older = makeSeries('s-old', '2026-08-01T17:00:00Z', '14.9')
    const newer = makeSeries('s-new', '2026-10-01T17:00:00Z', '14.10')
    const newerWithUpdatedRoster: ImportedSeries = {
      ...newer,
      games: [
        {
          ...newer.games[0]!,
          playerPicksByTeamId: {
            [TEAM_1.id]: [
              { champion: 'Ornn', playerId: 'np1' },
              { champion: 'Vi', playerId: 'np2' },
              { champion: 'Ahri', playerId: 'np3' },
              { champion: 'Jinx', playerId: 'np4' },
              { champion: 'Nautilus', playerId: 'np5' },
            ],
            [TEAM_2.id]: newer.games[0]!.playerPicksByTeamId![TEAM_2.id]!,
          },
        },
      ],
    }

    // Fresh series with only team1 linked
    const partialFresh = buildSeriesScoutingContext({
      allSeries: [older, newerWithUpdatedRoster],
      linkedTeamIds: { team1: TEAM_1.id },
      forkedImportedSeries: null,
      resolver: null,
      championsById: new Map(),
    })
    expect(partialFresh.mode).toBe('fresh')
    expect(partialFresh.cutoffMs).toBeNull()
    expect(partialFresh.selectedPatch).toBe('14.10')
    expect(partialFresh.windowMode).toBe('patch')
    expect(partialFresh.hasAnyLink).toBe(true)
    expect(partialFresh.teams.team1).toEqual({
      status: 'ready',
      teamId: TEAM_1.id,
      datasetTeamName: TEAM_1.name,
      startingPlayerIds: ['np1', 'np2', 'np3', 'np4', 'np5'],
    })
    expect(partialFresh.teams.team2).toEqual({ status: 'unlinked' })

    // Linked but no data loaded -> no-data, preserves teamId
    const noDataCtx = buildSeriesScoutingContext({
      allSeries: [],
      linkedTeamIds: { team1: TEAM_1.id },
      forkedImportedSeries: null,
      resolver: null,
      championsById: new Map(),
    })
    expect(noDataCtx.dataLoaded).toBe(false)
    expect(noDataCtx.hasAnyLink).toBe(true)
    expect(noDataCtx.teams.team1).toEqual({
      status: 'no-data',
      teamId: TEAM_1.id,
    })

    // Data loaded but stored ID missing -> not-found, preserves teamId
    const missingIdCtx = buildSeriesScoutingContext({
      allSeries: [older],
      linkedTeamIds: { team2: 'team-does-not-exist' },
      forkedImportedSeries: null,
      resolver: null,
      championsById: new Map(),
    })
    expect(missingIdCtx.teams.team1).toEqual({ status: 'unlinked' })
    expect(missingIdCtx.teams.team2).toEqual({
      status: 'not-found',
      teamId: 'team-does-not-exist',
    })
  })
})
