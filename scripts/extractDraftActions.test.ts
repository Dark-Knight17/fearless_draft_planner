import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { afterEach, describe, expect, it } from 'vitest'
import { parseCsvTable } from '../src/data/csvParser'
import { DRAFT_ACTION_HEADERS } from '../src/data/seriesImportSchema'
import {
  DRAFT_ACTIONS_FILE_NAME,
  extractDraftActionsFromDirectory,
} from './extractDraftActions'
import { PROJECT_ROOT } from './trimHostedData'

const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir !== undefined && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  }
})

interface DraftStep {
  sequence: number
  teamId: string
  action: 'ban' | 'pick'
  champion: string
}

function makeStandard20Steps(team1Id: string, team2Id: string): DraftStep[] {
  return [
    // First ban phase (1-6)
    { sequence: 1, teamId: team1Id, action: 'ban', champion: 'BanChamp01' },
    { sequence: 2, teamId: team2Id, action: 'ban', champion: 'BanChamp02' },
    { sequence: 3, teamId: team1Id, action: 'ban', champion: 'BanChamp03' },
    { sequence: 4, teamId: team2Id, action: 'ban', champion: 'BanChamp04' },
    { sequence: 5, teamId: team1Id, action: 'ban', champion: 'BanChamp05' },
    { sequence: 6, teamId: team2Id, action: 'ban', champion: 'BanChamp06' },
    // First pick phase (7-12)
    { sequence: 7, teamId: team1Id, action: 'pick', champion: 'PickT1A' },
    { sequence: 8, teamId: team2Id, action: 'pick', champion: 'PickT2A' },
    { sequence: 9, teamId: team2Id, action: 'pick', champion: 'PickT2B' },
    { sequence: 10, teamId: team1Id, action: 'pick', champion: 'PickT1B' },
    { sequence: 11, teamId: team1Id, action: 'pick', champion: 'PickT1C' },
    { sequence: 12, teamId: team2Id, action: 'pick', champion: 'PickT2C' },
    // Second ban phase (13-16)
    { sequence: 13, teamId: team2Id, action: 'ban', champion: 'BanChamp07' },
    { sequence: 14, teamId: team1Id, action: 'ban', champion: 'BanChamp08' },
    { sequence: 15, teamId: team2Id, action: 'ban', champion: 'BanChamp09' },
    { sequence: 16, teamId: team1Id, action: 'ban', champion: 'BanChamp10' },
    // Second pick phase (17-20)
    { sequence: 17, teamId: team2Id, action: 'pick', champion: 'PickT2D' },
    { sequence: 18, teamId: team1Id, action: 'pick', champion: 'PickT1D' },
    { sequence: 19, teamId: team1Id, action: 'pick', champion: 'PickT1E' },
    { sequence: 20, teamId: team2Id, action: 'pick', champion: 'PickT2E' },
  ]
}

function makeFeedLines(
  seriesId: string,
  gameId: string,
  steps: readonly DraftStep[],
): string[] {
  return steps.map((step, index) =>
    JSON.stringify({
      id: `env-${gameId}-${index}`,
      seriesId,
      sequenceNumber: index + 1,
      events: [
        {
          id: `ev-${gameId}-${index}`,
          type:
            step.action === 'ban'
              ? 'team-banned-character'
              : 'team-picked-character',
          actor: { id: step.teamId, type: 'team' },
          target: { state: { name: step.champion, type: 'character' } },
          seriesStateDelta: {
            id: seriesId,
            games: [
              {
                id: gameId,
                draftActions: [
                  {
                    sequenceNumber: step.sequence,
                    type: step.action,
                    drafter: { id: step.teamId, type: 'team' },
                    draftable: { name: step.champion, type: 'character' },
                  },
                ],
              },
            ],
          },
        },
      ],
    }),
  )
}

function makeRosterRowsForGame(
  seriesId: string,
  gameId: string,
  gameNumber: number,
  team1Id: string,
  team2Id: string,
  team1Picks: readonly string[],
  team2Picks: readonly string[],
): string[] {
  return [
    ...team1Picks.map(
      (champ, index) =>
        `lol,${seriesId},${gameId},${gameNumber},${team1Id},Cinder Hawks,p1-${index},PlayerOne${index},${champ},active`,
    ),
    ...team2Picks.map(
      (champ, index) =>
        `lol,${seriesId},${gameId},${gameNumber},${team2Id},Glass Harbor,p2-${index},PlayerTwo${index},${champ},active`,
    ),
  ]
}

describe('extractDraftActions', () => {
  it('passes valid 20-step games and omits games with 9 bans, sequence gaps, or roster pick mismatches', () => {
    const workspace = makeTempDir('fdp-extract-draft-')
    const metaDir = path.join(workspace, 'meta')
    const lolDir = path.join(workspace, 'lol')
    const outputDir = path.join(workspace, 'out')

    fs.mkdirSync(metaDir, { recursive: true })
    fs.mkdirSync(lolDir, { recursive: true })

    const t1 = 'team-ch'
    const t2 = 'team-gh'
    const validSteps = makeStandard20Steps(t1, t2)
    const t1Picks = ['PickT1A', 'PickT1B', 'PickT1C', 'PickT1D', 'PickT1E']
    const t2Picks = ['PickT2A', 'PickT2B', 'PickT2C', 'PickT2D', 'PickT2E']

    // Game 1: valid (20 steps, 10 bans, 10 picks matching roster)
    // Game 2: only 9 bans (missing step 16)
    const nineBansSteps = validSteps.filter((step) => step.sequence !== 16)
    // Game 3: sequence gap (step 12 renumbered to 21 -> 20 actions, 10 bans, 10 picks, gap at 12)
    const gapSteps = validSteps.map((step) =>
      step.sequence === 12 ? { ...step, sequence: 21 } : step,
    )
    // Game 4: roster mismatch (feed has PickT1E, roster has WrongChamp)
    const mismatchT1Picks = [
      'PickT1A',
      'PickT1B',
      'PickT1C',
      'PickT1D',
      'WrongChamp',
    ]

    fs.writeFileSync(
      path.join(metaDir, 'games.csv'),
      [
        'title,series_id,game_id,game_number,patch,finished,winner_team_id,team1_id,team1_name,team2_id,team2_name',
        `lol,s-1,g-valid,1,14.10,True,${t1},${t1},Cinder Hawks,${t2},Glass Harbor`,
        `lol,s-1,g-9bans,2,14.10,True,${t1},${t1},Cinder Hawks,${t2},Glass Harbor`,
        `lol,s-1,g-gap,3,14.10,True,${t2},${t1},Cinder Hawks,${t2},Glass Harbor`,
        `lol,s-1,g-mismatch,4,14.10,True,${t2},${t1},Cinder Hawks,${t2},Glass Harbor`,
        `val,s-val,g-val,1,9.0,True,${t1},${t1},ValA,${t2},ValB`,
      ].join('\n'),
      'utf8',
    )

    fs.writeFileSync(
      path.join(metaDir, 'rosters.csv'),
      [
        'title,series_id,game_id,game_number,team_id,team_name,player_id,player_name,character_name,participation_status',
        ...makeRosterRowsForGame('s-1', 'g-valid', 1, t1, t2, t1Picks, t2Picks),
        ...makeRosterRowsForGame('s-1', 'g-9bans', 2, t1, t2, t1Picks, t2Picks),
        ...makeRosterRowsForGame('s-1', 'g-gap', 3, t1, t2, t1Picks, t2Picks),
        ...makeRosterRowsForGame(
          's-1',
          'g-mismatch',
          4,
          t1,
          t2,
          mismatchT1Picks,
          t2Picks,
        ),
      ].join('\n'),
      'utf8',
    )

    // Compress feed with zstd just like the real GRID feeds
    const jsonlPayload = [
      ...makeFeedLines('s-1', 'g-valid', validSteps),
      ...makeFeedLines('s-1', 'g-9bans', nineBansSteps),
      ...makeFeedLines('s-1', 'g-gap', gapSteps),
      ...makeFeedLines('s-1', 'g-mismatch', validSteps),
    ].join('\n')
    const compressed = zlib.zstdCompressSync(Buffer.from(jsonlPayload, 'utf8'))
    fs.writeFileSync(path.join(lolDir, 'events_s-1_grid.jsonl.zst'), compressed)

    const summary = extractDraftActionsFromDirectory(metaDir, outputDir)

    expect(summary.fileName).toBe(DRAFT_ACTIONS_FILE_NAME)
    expect(summary.gamesChecked).toBe(4)
    expect(summary.gamesPassed).toBe(1)
    expect(summary.gamesFailed).toBe(3)
    expect(summary.rowCount).toBe(20)
    expect(summary.byteSize).toBeGreaterThan(0)

    const outText = fs.readFileSync(
      path.join(outputDir, DRAFT_ACTIONS_FILE_NAME),
      'utf8',
    )
    const table = parseCsvTable(outText)
    expect(table.headers).toEqual(DRAFT_ACTION_HEADERS)
    expect(table.rows).toHaveLength(20)
    expect(table.rows.every((row) => row.game_id === 'g-valid')).toBe(true)
    expect(table.rows.map((row) => Number(row.sequence))).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    )
    expect(outText).not.toContain('PlayerOne')
    expect(outText).not.toContain('g-9bans')
    expect(outText).not.toContain('g-gap')
    expect(outText).not.toContain('g-mismatch')
  })

  it('refuses to write draft_actions.csv inside the project directory', () => {
    const inputDir = makeTempDir('fdp-extract-refuse-')
    const insideOutput = path.join(PROJECT_ROOT, 'public', 'draft-out')

    expect(() =>
      extractDraftActionsFromDirectory(inputDir, insideOutput),
    ).toThrow(/inside the project directory/i)
    expect(fs.existsSync(insideOutput)).toBe(false)
  })
})
