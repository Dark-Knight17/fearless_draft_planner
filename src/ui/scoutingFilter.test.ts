import { describe, expect, it } from 'vitest'
import type { ImportedSeries, ImportedTeam } from '../data/seriesImport'
import {
  buildLinkedScoutingContext,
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
    expect(ctx?.teamIds).toEqual({ team1: TEAM_1.id, team2: TEAM_2.id })
    expect(ctx?.cutoffMs).toBe(Date.parse('2026-10-10T17:00:00Z'))
    expect(ctx?.selectedPatch).toBe('14.10')
    expect(ctx?.windowMode).toBe('patch')
    expect(ctx?.startingPlayerIds.team1).toEqual(['p1', 'p2', 'p3', 'p4', 'p5'])
    expect(ctx?.startingPlayerIds.team2).toEqual(['q1', 'q2', 'q3', 'q4', 'q5'])
  })
})
