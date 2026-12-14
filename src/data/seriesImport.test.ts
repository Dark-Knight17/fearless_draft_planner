import { describe, expect, it } from 'vitest'
import {
  hasDraftActionsTable,
  importSeriesFromCsvFiles,
} from './seriesImport'

const SERIES_HEADER = 'series_id,event,stage,scheduled_start,teams'
const GAMES_HEADER =
  'title,series_id,game_number,finished,winner_team_id,team1_id,team1_name,team2_id,team2_name'
const ROSTERS_HEADER =
  'title,series_id,game_number,team_id,team_name,character_name,participation_status'

function makeRosterRows(
  seriesId: string,
  gameNumber: number,
  teamId: string,
  teamName: string,
  champions: readonly string[],
  title = 'lol',
): string[] {
  return champions.map(
    (champion) =>
      `${title},${seriesId},${gameNumber},${teamId},${teamName},${champion},active`,
  )
}

describe('importSeriesFromCsvFiles', () => {
  it('recognizes tables by header columns regardless of filenames and ignores extra files', () => {
    const seriesCsv = [
      SERIES_HEADER,
      'series-1,Aurora Cup,Finals,2026-06-10T18:00:00Z,Emerald Wolves vs Amber Hawks',
    ].join('\n')

    const gamesCsv = [
      GAMES_HEADER,
      'lol,series-1,1,True,team-ew,team-ew,Emerald Wolves,team-ah,Amber Hawks',
    ].join('\n')

    const rostersCsv = [
      ROSTERS_HEADER,
      ...makeRosterRows('series-1', 1, 'team-ew', 'Emerald Wolves', [
        'Ashpaw',
        'Brineblade',
        'Cinderwing',
        'Dr. Quill',
        'Emberhorn',
      ]),
      ...makeRosterRows('series-1', 1, 'team-ah', 'Amber Hawks', [
        'Frostveil',
        'Gloomfang',
        'Hollowreed',
        'Ironbloom',
        'Jadeclaw',
      ]),
    ].join('\n')

    const result = importSeriesFromCsvFiles([
      { name: 'notes.csv', text: 'note_id,author\nn-1,coach' },
      { name: 'arbitrary-rosters-export.txt', text: rostersCsv },
      { name: 'renamed_schedule.dat', text: seriesCsv },
      { name: 'match_list.csv', text: gamesCsv },
    ])

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.value).toHaveLength(1)
    expect(result.value[0]).toEqual({
      id: 'series-1',
      event: 'Aurora Cup',
      stage: 'Finals',
      scheduledStart: '2026-06-10T18:00:00Z',
      teamsLabel: 'Emerald Wolves vs Amber Hawks',
      teams: [
        { id: 'team-ew', name: 'Emerald Wolves' },
        { id: 'team-ah', name: 'Amber Hawks' },
      ],
      games: [
        {
          gameNumber: 1,
          finished: true,
          winnerTeamId: 'team-ew',
          picksByTeamId: {
            'team-ew': [
              'Ashpaw',
              'Brineblade',
              'Cinderwing',
              'Dr. Quill',
              'Emberhorn',
            ],
            'team-ah': [
              'Frostveil',
              'Gloomfang',
              'Hollowreed',
              'Ironbloom',
              'Jadeclaw',
            ],
          },
        },
      ],
      validGameCount: 1,
    })
  })

  it('returns MissingTables naming every absent required table', () => {
    const onlyGames = importSeriesFromCsvFiles([
      { name: 'games.csv', text: GAMES_HEADER },
      { name: 'extra.csv', text: 'foo,bar\n1,2' },
    ])

    expect(onlyGames).toEqual({
      ok: false,
      error: {
        code: 'MissingTables',
        missingTables: ['series', 'rosters'],
      },
    })

    const noneProvided = importSeriesFromCsvFiles([])
    expect(noneProvided).toEqual({
      ok: false,
      error: {
        code: 'MissingTables',
        missingTables: ['series', 'games', 'rosters'],
      },
    })
  })

  it('keeps only title == "lol" rows in games and rosters', () => {
    const seriesCsv = [
      SERIES_HEADER,
      'series-mixed,Dual Arena,Group Stage,2026-07-01T12:00:00Z,Solar Lynx vs Tidal Owls',
    ].join('\n')

    const gamesCsv = [
      GAMES_HEADER,
      'val,series-mixed,1,True,team-val-1,team-val-1,Val Squad 1,team-val-2,Val Squad 2',
      'lol,series-mixed,1,True,team-sl,team-sl,Solar Lynx,team-to,Tidal Owls',
    ].join('\n')

    const rostersCsv = [
      ROSTERS_HEADER,
      ...makeRosterRows(
        'series-mixed',
        1,
        'team-sl',
        'Solar Lynx',
        ['ValAgentA', 'ValAgentB', 'ValAgentC', 'ValAgentD', 'ValAgentE'],
        'val',
      ),
      ...makeRosterRows('series-mixed', 1, 'team-sl', 'Solar Lynx', [
        'Ashpaw',
        'Brineblade',
        'Cinderwing',
        'Dr. Quill',
        'Emberhorn',
      ]),
      ...makeRosterRows('series-mixed', 1, 'team-to', 'Tidal Owls', [
        'Frostveil',
        'Gloomfang',
        'Hollowreed',
        'Ironbloom',
        'Jadeclaw',
      ]),
    ].join('\n')

    const result = importSeriesFromCsvFiles([
      { name: 'series.csv', text: seriesCsv },
      { name: 'games.csv', text: gamesCsv },
      { name: 'rosters.csv', text: rostersCsv },
    ])

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const imported = result.value[0]!
    expect(imported.teams).toEqual([
      { id: 'team-sl', name: 'Solar Lynx' },
      { id: 'team-to', name: 'Tidal Owls' },
    ])
    expect(imported.games).toHaveLength(1)
    expect(imported.validGameCount).toBe(1)
    expect(imported.games[0]!.picksByTeamId['team-sl']).toEqual([
      'Ashpaw',
      'Brineblade',
      'Cinderwing',
      'Dr. Quill',
      'Emberhorn',
    ])
  })

  it('handles messy series data: inactive substitutes, unfinished games, numbering gaps, and zero-game series without dropping rows', () => {
    const seriesCsv = [
      SERIES_HEADER,
      'series-unfinished,Summit League,Week 2,2026-08-02T18:00:00Z,Emerald Wolves vs Amber Hawks',
      'series-gap,Summit League,Week 3,2026-08-05T18:00:00Z,Solar Lynx vs Tidal Owls',
      'series-empty,Summit League,Week 1,, Quartz Bears vs Cobalt Stags',
    ].join('\n')

    const gamesCsv = [
      GAMES_HEADER,
      // series-unfinished: Game 1 valid (with inactive sub), Game 2 unfinished with blank winner
      'lol,series-unfinished,1,True,team-ew,team-ew,Emerald Wolves,team-ah,Amber Hawks',
      'lol,series-unfinished,2,False,,team-ew,Emerald Wolves,team-ah,Amber Hawks',
      // series-gap: Game 1 valid, Game 3 valid, Game 2 missing
      'lol,series-gap,3,True,team-to,team-sl,Solar Lynx,team-to,Tidal Owls',
      'lol,series-gap,1,True,team-sl,team-sl,Solar Lynx,team-to,Tidal Owls',
    ].join('\n')

    const rostersCsv = [
      ROSTERS_HEADER,
      // series-unfinished Game 1: 5 active per team + 1 inactive sub with empty character_name + 1 active row with empty character_name
      ...makeRosterRows('series-unfinished', 1, 'team-ew', 'Emerald Wolves', [
        'Ashpaw',
        'Brineblade',
        'Cinderwing',
        'Dr. Quill',
        'Emberhorn',
      ]),
      'lol,series-unfinished,1,team-ew,Emerald Wolves,,inactive',
      'lol,series-unfinished,1,team-ew,Emerald Wolves,SubChampShouldIgnore,inactive',
      'lol,series-unfinished,1,team-ah,Amber Hawks,,active',
      ...makeRosterRows('series-unfinished', 1, 'team-ah', 'Amber Hawks', [
        'Frostveil',
        'Gloomfang',
        'Hollowreed',
        'Ironbloom',
        'Jadeclaw',
      ]),
      // series-unfinished Game 2: blank champions while unfinished
      'lol,series-unfinished,2,team-ew,Emerald Wolves,,active',
      'lol,series-unfinished,2,team-ah,Amber Hawks,,active',
      // series-gap Game 1 & Game 3: both have 5 active picks per team
      ...makeRosterRows('series-gap', 1, 'team-sl', 'Solar Lynx', [
        'Ashpaw',
        'Brineblade',
        'Cinderwing',
        'Dr. Quill',
        'Emberhorn',
      ]),
      ...makeRosterRows('series-gap', 1, 'team-to', 'Tidal Owls', [
        'Frostveil',
        'Gloomfang',
        'Hollowreed',
        'Ironbloom',
        'Jadeclaw',
      ]),
      ...makeRosterRows('series-gap', 3, 'team-sl', 'Solar Lynx', [
        'Kestrel',
        'Loomweaver',
        'Mistral',
        'Nightbough',
        'Oathkeeper',
      ]),
      ...makeRosterRows('series-gap', 3, 'team-to', 'Tidal Owls', [
        'Pyrecrest',
        'Quicksilver',
        'Riftwalker',
        'Stormcall',
        'Thornbark',
      ]),
    ].join('\n')

    const result = importSeriesFromCsvFiles([
      { name: 'series.csv', text: seriesCsv },
      { name: 'games.csv', text: gamesCsv },
      { name: 'rosters.csv', text: rostersCsv },
    ])

    expect(result.ok).toBe(true)
    if (!result.ok) return

    // Sorted newest scheduledStart first, with missing scheduledStart kept at the end
    expect(result.value.map((series) => series.id)).toEqual([
      'series-gap',
      'series-unfinished',
      'series-empty',
    ])

    const gapSeries = result.value[0]!
    expect(gapSeries.games.map((game) => game.gameNumber)).toEqual([1, 3])
    expect(gapSeries.validGameCount).toBe(1)

    const unfinishedSeries = result.value[1]!
    expect(unfinishedSeries.games).toHaveLength(2)
    expect(unfinishedSeries.validGameCount).toBe(1)
    expect(unfinishedSeries.games[1]).toEqual({
      gameNumber: 2,
      finished: false,
      winnerTeamId: null,
      picksByTeamId: {
        'team-ew': [],
        'team-ah': [],
      },
    })

    const emptySeries = result.value[2]!
    expect(emptySeries.teams).toBeNull()
    expect(emptySeries.games).toEqual([])
    expect(emptySeries.validGameCount).toBe(0)
  })

  it('joins games and rosters strictly by team_id across team name changes and side swaps', () => {
    const seriesCsv = [
      SERIES_HEADER,
      'series-swap, Winter Split, Semifinals,2026-09-14T20:00:00Z,Emerald Wolves vs Amber Hawks',
    ].join('\n')

    const gamesCsv = [
      GAMES_HEADER,
      // Game 1: team-ew is team1, team-ah is team2
      'lol,series-swap,1,True,team-ew,team-ew,Emerald Wolves,team-ah,Amber Hawks',
      // Game 2: sides swap AND team names change in CSV
      'lol,series-swap,2,True,team-ah,team-ah,Amber Hawks Club,team-ew,Emerald Wolves Gaming',
    ].join('\n')

    const rostersCsv = [
      ROSTERS_HEADER,
      ...makeRosterRows('series-swap', 1, 'team-ew', 'Emerald Wolves', [
        'Ashpaw',
        'Brineblade',
        'Cinderwing',
        'Dr. Quill',
        'Emberhorn',
      ]),
      ...makeRosterRows('series-swap', 1, 'team-ah', 'Amber Hawks', [
        'Frostveil',
        'Gloomfang',
        'Hollowreed',
        'Ironbloom',
        'Jadeclaw',
      ]),
      // In Game 2 rosters, team_name differs even further, but team_id matches
      ...makeRosterRows('series-swap', 2, 'team-ew', 'EW Rebrand', [
        'Kestrel',
        'Loomweaver',
        'Mistral',
        'Nightbough',
        'Oathkeeper',
      ]),
      ...makeRosterRows('series-swap', 2, 'team-ah', 'AH Rebrand', [
        'Pyrecrest',
        'Quicksilver',
        'Riftwalker',
        'Stormcall',
        'Thornbark',
      ]),
    ].join('\n')

    const result = importSeriesFromCsvFiles([
      { name: 's.csv', text: seriesCsv },
      { name: 'g.csv', text: gamesCsv },
      { name: 'r.csv', text: rostersCsv },
    ])

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const imported = result.value[0]!
    // Teams stay fixed in Game 1's team1/team2 order and names
    expect(imported.teams).toEqual([
      { id: 'team-ew', name: 'Emerald Wolves' },
      { id: 'team-ah', name: 'Amber Hawks' },
    ])
    expect(imported.validGameCount).toBe(2)
    expect(imported.games[1]!.winnerTeamId).toBe('team-ah')
    expect(imported.games[1]!.picksByTeamId['team-ew']).toEqual([
      'Kestrel',
      'Loomweaver',
      'Mistral',
      'Nightbough',
      'Oathkeeper',
    ])
    expect(imported.games[1]!.picksByTeamId['team-ah']).toEqual([
      'Pyrecrest',
      'Quicksilver',
      'Riftwalker',
      'Stormcall',
      'Thornbark',
    ])
  })

  it('recognizes optional draft_actions CSV by headers and attaches draftActions via game_id or pick fallback', () => {
    const seriesCsv = [
      SERIES_HEADER,
      'series-1,Aurora Cup,Finals,2026-06-10T18:00:00Z,Emerald Wolves vs Amber Hawks',
    ].join('\n')

    const gamesCsvWithId = [
      `${GAMES_HEADER},game_id`,
      'lol,series-1,1,True,team-ew,team-ew,Emerald Wolves,team-ah,Amber Hawks,game-100',
    ].join('\n')

    const rostersCsv = [
      ROSTERS_HEADER,
      ...makeRosterRows('series-1', 1, 'team-ew', 'Emerald Wolves', [
        'Ashpaw',
        'Brineblade',
        'Cinderwing',
        'Dr. Quill',
        'Emberhorn',
      ]),
      ...makeRosterRows('series-1', 1, 'team-ah', 'Amber Hawks', [
        'Frostveil',
        'Gloomfang',
        'Hollowreed',
        'Ironbloom',
        'Jadeclaw',
      ]),
    ].join('\n')

    const draftCsv = [
      'series_id,game_id,sequence,team_id,action,champion',
      'series-1,game-100,1,team-ew,ban,BanAlpha',
      'series-1,game-100,7,team-ew,pick,Ashpaw',
      'series-1,game-100,8,team-ah,pick,Frostveil',
      'series-1,game-100,9,team-ah,pick,Gloomfang',
      'series-1,game-100,10,team-ew,pick,Brineblade',
      'series-1,game-100,11,team-ew,pick,Cinderwing',
      'series-1,game-100,12,team-ah,pick,Hollowreed',
      'series-1,game-100,17,team-ah,pick,Ironbloom',
      'series-1,game-100,18,team-ew,pick,Dr. Quill',
      'series-1,game-100,19,team-ew,pick,Emberhorn',
      'series-1,game-100,20,team-ah,pick,Jadeclaw',
    ].join('\n')

    const filesWithDraft = [
      { name: 'series.csv', text: seriesCsv },
      { name: 'games.csv', text: gamesCsvWithId },
      { name: 'rosters.csv', text: rostersCsv },
      { name: 'custom_drafts.csv', text: draftCsv },
    ]
    expect(hasDraftActionsTable(filesWithDraft)).toBe(true)
    expect(hasDraftActionsTable(filesWithDraft.slice(0, 3))).toBe(false)

    const resultWithId = importSeriesFromCsvFiles(filesWithDraft)
    expect(resultWithId.ok).toBe(true)
    if (resultWithId.ok) {
      const actions = resultWithId.value[0]?.games[0]?.draftActions ?? []
      expect(actions).toHaveLength(11)
      expect(actions[0]).toEqual({
        sequence: 1,
        teamId: 'team-ew',
        action: 'ban',
        champion: 'BanAlpha',
      })
    }

    // Fallback match by picks when games.csv lacks game_id
    const gamesCsvNoId = [
      GAMES_HEADER,
      'lol,series-1,1,True,team-ew,team-ew,Emerald Wolves,team-ah,Amber Hawks',
    ].join('\n')
    const resultFallback = importSeriesFromCsvFiles([
      { name: 'series.csv', text: seriesCsv },
      { name: 'games.csv', text: gamesCsvNoId },
      { name: 'rosters.csv', text: rostersCsv },
      { name: 'draft_actions.csv', text: draftCsv },
    ])
    expect(resultFallback.ok).toBe(true)
    if (resultFallback.ok) {
      expect(resultFallback.value[0]?.games[0]?.draftActions).toHaveLength(11)
    }
  })

  it('parses optional opaque player_id onto playerPicksByTeamId without storing player names', () => {
    const seriesCsv = [
      SERIES_HEADER,
      'series-p,Aurora Cup,Finals,2026-06-10T18:00:00Z,Emerald Wolves vs Amber Hawks',
    ].join('\n')
    const gamesCsv = [
      GAMES_HEADER,
      'lol,series-p,1,True,team-ew,team-ew,Emerald Wolves,team-ah,Amber Hawks',
    ].join('\n')
    const rostersCsv = [
      `${ROSTERS_HEADER},player_id,player_name`,
      'lol,series-p,1,team-ew,Emerald Wolves,Ashpaw,active,1001,HiddenNameOne',
      'lol,series-p,1,team-ew,Emerald Wolves,Brineblade,active,1002,HiddenNameTwo',
      'lol,series-p,1,team-ah,Amber Hawks,Frostveil,active,2001,HiddenNameThree',
    ].join('\n')

    const result = importSeriesFromCsvFiles([
      { name: 'series.csv', text: seriesCsv },
      { name: 'games.csv', text: gamesCsv },
      { name: 'rosters.csv', text: rostersCsv },
    ])

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const game = result.value[0]?.games[0]
    expect(game?.playerPicksByTeamId?.['team-ew']).toEqual([
      { champion: 'Ashpaw', playerId: '1001' },
      { champion: 'Brineblade', playerId: '1002' },
    ])
    expect(game?.playerPicksByTeamId?.['team-ah']).toEqual([
      { champion: 'Frostveil', playerId: '2001' },
    ])
    expect(JSON.stringify(game)).not.toContain('HiddenName')
  })
})
