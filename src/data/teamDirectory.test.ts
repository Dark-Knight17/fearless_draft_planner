import { describe, expect, it } from 'vitest'
import type { ImportedGame, ImportedSeries, ImportedTeam } from './seriesImport'
import { buildImportedTeamDirectory, filterImportedTeams } from './teamDirectory'

function makeGame(
  gameNumber: number,
  team1Id: string,
  team2Id: string,
  finished = true,
): ImportedGame {
  return {
    gameNumber,
    finished,
    winnerTeamId: finished ? team1Id : null,
    picksByTeamId: {
      [team1Id]: ['Rumble', 'Vi', 'Ahri', 'Jinx', 'Thresh'],
      [team2Id]: ['Ornn', 'Sejuani', 'Orianna', 'Varus', 'Nautilus'],
    },
  }
}

function makeSeries(
  id: string,
  scheduledStart: string,
  team1: ImportedTeam,
  team2: ImportedTeam,
  games: readonly ImportedGame[],
): ImportedSeries {
  return {
    id,
    event: 'Lantern Cup',
    stage: 'Playoffs',
    scheduledStart,
    teamsLabel: `${team1.name} vs ${team2.name}`,
    teams: [team1, team2],
    games,
    validGameCount: games.filter((g) => g.finished).length,
  }
}

describe('teamDirectory', () => {
  it('builds a directory with game counts, latest display name, and last played date, distinguishing teams with similar names', () => {
    const hawksA: ImportedTeam = { id: 'team-ch-1', name: 'Cinder Hawks' }
    const hawksB: ImportedTeam = {
      id: 'team-ch-2',
      name: 'Cinder Hawks Academy',
    }
    const harbor: ImportedTeam = { id: 'team-gh', name: 'Glass Harbor' }

    const allSeries: ImportedSeries[] = [
      makeSeries('s1', '2026-06-10T12:00:00Z', hawksA, harbor, [
        makeGame(1, hawksA.id, harbor.id),
        makeGame(2, hawksA.id, harbor.id),
        makeGame(3, hawksA.id, harbor.id, false), // unfinished -> ignored
      ]),
      makeSeries(
        's2',
        '2026-09-14T15:00:00Z',
        { id: 'team-ch-1', name: 'Cinder Hawks Prime' },
        hawksB,
        [makeGame(1, hawksA.id, hawksB.id)],
      ),
    ]

    const directory = buildImportedTeamDirectory(allSeries)
    expect(directory).toHaveLength(3)
    expect(directory[0]).toMatchObject({
      id: 'team-ch-1',
      name: 'Cinder Hawks Prime',
      gameCount: 3,
      lastPlayedIso: '2026-09-14T15:00:00.000Z',
    })
    expect(directory[1]).toMatchObject({
      id: 'team-gh',
      name: 'Glass Harbor',
      gameCount: 2,
      lastPlayedIso: '2026-06-10T12:00:00.000Z',
    })
    expect(directory[2]).toMatchObject({
      id: 'team-ch-2',
      name: 'Cinder Hawks Academy',
      gameCount: 1,
      lastPlayedIso: '2026-09-14T15:00:00.000Z',
    })
  })

  it('filters case-insensitively by team name and ranks prefix matches before substring matches', () => {
    const directory = buildImportedTeamDirectory([
      makeSeries(
        's1',
        '2026-08-01T12:00:00Z',
        { id: 'team-1', name: 'North Harbor' },
        { id: 'team-2', name: 'Harbor Crest' },
        [
          makeGame(1, 'team-1', 'team-2'),
          makeGame(2, 'team-1', 'team-2'),
        ],
      ),
    ])

    const results = filterImportedTeams(directory, 'harbor')
    expect(results.map((t) => t.name)).toEqual([
      'Harbor Crest',
      'North Harbor',
    ])

    // Does not match opaque team IDs when display name doesn't match
    expect(filterImportedTeams(directory, 'team-1')).toEqual([])
  })
})
