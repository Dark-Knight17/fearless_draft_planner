import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { parseCsvTable } from '../src/data/csvParser'
import {
  importSeriesFromCsvFiles,
  REQUIRED_HEADERS,
} from '../src/data/seriesImport'
import {
  isPathInsideProject,
  PROJECT_ROOT,
  trimHostedDataDirectory,
} from './trimHostedData'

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

describe('trimHostedData', () => {
  it('filters columns to importer-required headers, keeps only lol rows, drops player columns, and round-trips quoted fields through the real importer', () => {
    const workspace = makeTempDir('fdp-trim-fixture-')
    const metaDir = path.join(workspace, 'meta')
    const lolDir = path.join(workspace, 'lol')
    const outputDir = path.join(workspace, 'out')

    fs.mkdirSync(metaDir, { recursive: true })
    fs.mkdirSync(lolDir, { recursive: true })

    // series.csv in lol/ with extra columns, quoted comma/quote fields, and a non-lol row
    const seriesInput = [
      'title,series_id,event,stage,scheduled_start,teams,internal_notes,broadcast_url',
      'lol,s-quoted,"Lantern Cup, Spring","Grand ""Finals""",2026-05-01T18:00:00Z,"Cinder Hawks, North vs Glass Harbor",secret note,https://example.test/private',
      'val,s-val-only,Other Arena,Finals,2026-05-02T18:00:00Z,Alpha vs Beta,drop me,https://example.test/val',
    ].join('\n')
    fs.writeFileSync(path.join(lolDir, 'series.csv'), seriesInput, 'utf8')

    // Also place a decoy non-LoL series.csv in meta/ to confirm lol/series.csv takes priority
    fs.writeFileSync(
      path.join(metaDir, 'series.csv'),
      [
        'series_id,event,stage,scheduled_start,teams',
        's-decoy,Wrong Event,Wrong Stage,2026-01-01T00:00:00Z,Decoy A vs Decoy B',
      ].join('\n'),
      'utf8',
    )

    const gamesInput = [
      'title,series_id,game_number,finished,winner_team_id,team1_id,team1_name,team2_id,team2_name,duration_seconds,patch_note',
      'val,s-quoted,1,True,t-v1,t-v1,Val One,t-v2,Val Two,1900,drop-val',
      'lol,s-quoted,1,True,t-ch,t-ch,"Cinder Hawks, North",t-gh,Glass Harbor,2105,keep-lol',
    ].join('\n')
    fs.writeFileSync(path.join(metaDir, 'games.csv'), gamesInput, 'utf8')

    const rostersInput = [
      'title,series_id,game_number,team_id,team_name,player_id,player_name,character_name,participation_status,extra_stat',
      'val,s-quoted,1,t-v1,Val One,p-v1,ValPlayer,ValAgent,active,99',
      'lol,s-quoted,1,t-ch,"Cinder Hawks, North",p-101,SecretPlayerOne,Aatrox,active,1',
      'lol,s-quoted,1,t-ch,"Cinder Hawks, North",p-102,SecretPlayerTwo,Lee Sin,active,2',
      'lol,s-quoted,1,t-ch,"Cinder Hawks, North",p-103,SecretPlayerThree,Ahri,active,3',
      'lol,s-quoted,1,t-ch,"Cinder Hawks, North",p-104,SecretPlayerFour,Jinx,active,4',
      'lol,s-quoted,1,t-ch,"Cinder Hawks, North",p-105,SecretPlayerFive,Thresh,active,5',
      'lol,s-quoted,1,t-ch,"Cinder Hawks, North",p-106,SecretBenchPlayer,,inactive,0',
      'lol,s-quoted,1,t-gh,Glass Harbor,p-201,SecretOppOne,Gnar,active,1',
      'lol,s-quoted,1,t-gh,Glass Harbor,p-202,SecretOppTwo,Vi,active,2',
      'lol,s-quoted,1,t-gh,Glass Harbor,p-203,SecretOppThree,Orianna,active,3',
      'lol,s-quoted,1,t-gh,Glass Harbor,p-204,SecretOppFour,"Kai\'Sa",active,4',
      'lol,s-quoted,1,t-gh,Glass Harbor,p-205,SecretOppFive,Nautilus,active,5',
    ].join('\n')
    fs.writeFileSync(path.join(metaDir, 'rosters.csv'), rostersInput, 'utf8')

    const summaries = trimHostedDataDirectory(metaDir, outputDir)
    expect(summaries.map((item) => item.fileName)).toEqual([
      'series.csv',
      'games.csv',
      'rosters.csv',
    ])
    expect(summaries.map((item) => item.rowCount)).toEqual([1, 1, 11])
    for (const summary of summaries) {
      expect(summary.byteSize).toBeGreaterThan(0)
    }

    const outSeries = fs.readFileSync(path.join(outputDir, 'series.csv'), 'utf8')
    const outGames = fs.readFileSync(path.join(outputDir, 'games.csv'), 'utf8')
    const outRosters = fs.readFileSync(
      path.join(outputDir, 'rosters.csv'),
      'utf8',
    )

    // Exact required headers plus optional opaque player_id on rosters
    expect(parseCsvTable(outSeries).headers).toEqual(REQUIRED_HEADERS.series)
    expect(parseCsvTable(outGames).headers).toEqual(REQUIRED_HEADERS.games)
    expect(parseCsvTable(outRosters).headers).toEqual([
      ...REQUIRED_HEADERS.rosters,
      'player_id',
    ])

    // Player names and non-lol data completely removed; opaque player_id kept for internal role/roster logic
    expect(outRosters).toContain('player_id')
    expect(outRosters).not.toContain('player_name')
    expect(outRosters).not.toContain('SecretPlayer')
    expect(outRosters).not.toContain('SecretOpp')
    expect(outRosters).not.toContain('SecretBenchPlayer')
    expect(outRosters).not.toContain('ValAgent')
    expect(outSeries).not.toContain('s-val-only')
    expect(outSeries).not.toContain('s-decoy')
    expect(outSeries).not.toContain('internal_notes')
    expect(outGames).not.toContain('Val One')
    expect(outGames).not.toContain('duration_seconds')

    // Round-trip through the real importer preserves quoted commas and quotes
    const imported = importSeriesFromCsvFiles([
      { name: 'series.csv', text: outSeries },
      { name: 'games.csv', text: outGames },
      { name: 'rosters.csv', text: outRosters },
    ])

    expect(imported.ok).toBe(true)
    if (!imported.ok) {
      return
    }

    expect(imported.value).toHaveLength(1)
    const series = imported.value[0]!
    expect(series.id).toBe('s-quoted')
    expect(series.event).toBe('Lantern Cup, Spring')
    expect(series.stage).toBe('Grand "Finals"')
    expect(series.teams).toEqual([
      { id: 't-ch', name: 'Cinder Hawks, North' },
      { id: 't-gh', name: 'Glass Harbor' },
    ])
    expect(series.validGameCount).toBe(1)
    expect(series.games[0]?.picksByTeamId['t-ch']).toEqual([
      'Aatrox',
      'Lee Sin',
      'Ahri',
      'Jinx',
      'Thresh',
    ])
    expect(series.games[0]?.picksByTeamId['t-gh']).toEqual([
      'Gnar',
      'Vi',
      'Orianna',
      "Kai'Sa",
      'Nautilus',
    ])
  })

  it('refuses an output path inside the project directory', () => {
    const inputDir = makeTempDir('fdp-trim-refuse-')
    const insideRoot = PROJECT_ROOT
    const insideSubdir = path.join(PROJECT_ROOT, 'public', 'hosted-out')
    const insideDotDotName = path.join(PROJECT_ROOT, '..tricky-inside')
    const outsideDir = path.join(os.tmpdir(), 'fdp-outside-target')

    expect(isPathInsideProject(insideRoot)).toBe(true)
    expect(isPathInsideProject(insideSubdir)).toBe(true)
    expect(isPathInsideProject(insideDotDotName)).toBe(true)
    expect(isPathInsideProject(outsideDir)).toBe(false)

    expect(() => trimHostedDataDirectory(inputDir, insideSubdir)).toThrow(
      /inside the project directory/i,
    )
    expect(fs.existsSync(insideSubdir)).toBe(false)
  })

  it('runs directly via node type-stripping and prints only file names, row counts, and byte sizes', () => {
    const workspace = makeTempDir('fdp-trim-cli-')
    const metaDir = path.join(workspace, 'meta')
    const lolDir = path.join(metaDir, 'lol')
    const outputDir = path.join(workspace, 'trimmed')

    fs.mkdirSync(lolDir, { recursive: true })

    fs.writeFileSync(
      path.join(lolDir, 'series.csv'),
      [
        'series_id,event,stage,scheduled_start,teams',
        's-cli,SecretEventName,Finals,2026-06-01T12:00:00Z,SecretTeamA vs SecretTeamB',
      ].join('\n'),
      'utf8',
    )
    fs.writeFileSync(
      path.join(metaDir, 'games.csv'),
      [
        'title,series_id,game_number,finished,winner_team_id,team1_id,team1_name,team2_id,team2_name',
        'lol,s-cli,1,True,t1,t1,SecretTeamA,t2,SecretTeamB',
      ].join('\n'),
      'utf8',
    )
    fs.writeFileSync(
      path.join(metaDir, 'rosters.csv'),
      [
        'title,series_id,game_number,team_id,team_name,player_name,character_name,participation_status',
        'lol,s-cli,1,t1,SecretTeamA,SecretPlayerX,Aatrox,active',
      ].join('\n'),
      'utf8',
    )

    const stdout = execFileSync(
      process.execPath,
      [path.join(PROJECT_ROOT, 'scripts', 'trimHostedData.ts'), metaDir, outputDir],
      { encoding: 'utf8' },
    )

    expect(stdout).toMatch(/series\.csv: 1 rows, \d+ bytes/)
    expect(stdout).toMatch(/games\.csv: 1 rows, \d+ bytes/)
    expect(stdout).toMatch(/rosters\.csv: 1 rows, \d+ bytes/)
    expect(stdout).not.toContain('SecretEventName')
    expect(stdout).not.toContain('SecretTeamA')
    expect(stdout).not.toContain('SecretPlayerX')
    expect(stdout).not.toContain('Aatrox')
  })

  it('preserves the optional patch column on games.csv and round-trips it through the importer', () => {
    const workspace = makeTempDir('fdp-trim-patch-')
    const metaDir = path.join(workspace, 'meta')
    const lolDir = path.join(workspace, 'lol')
    const outputDir = path.join(workspace, 'out')

    fs.mkdirSync(metaDir, { recursive: true })
    fs.mkdirSync(lolDir, { recursive: true })

    fs.writeFileSync(
      path.join(lolDir, 'series.csv'),
      [
        'series_id,event,stage,scheduled_start,teams',
        's-patch,Lantern Cup,Finals,2026-06-01T12:00:00Z,Cinder Hawks vs Glass Harbor',
      ].join('\n'),
      'utf8',
    )
    fs.writeFileSync(
      path.join(metaDir, 'games.csv'),
      [
        'title,series_id,game_number,patch,finished,winner_team_id,team1_id,team1_name,team2_id,team2_name,extra_col',
        'lol,s-patch,1,14.10,True,t1,t1,Cinder Hawks,t2,Glass Harbor,drop-me',
      ].join('\n'),
      'utf8',
    )
    fs.writeFileSync(
      path.join(metaDir, 'rosters.csv'),
      [
        'title,series_id,game_number,team_id,team_name,character_name,participation_status',
        'lol,s-patch,1,t1,Cinder Hawks,Aatrox,active',
      ].join('\n'),
      'utf8',
    )

    trimHostedDataDirectory(metaDir, outputDir)

    const outSeries = fs.readFileSync(path.join(outputDir, 'series.csv'), 'utf8')
    const outGames = fs.readFileSync(path.join(outputDir, 'games.csv'), 'utf8')
    const outRosters = fs.readFileSync(
      path.join(outputDir, 'rosters.csv'),
      'utf8',
    )

    expect(parseCsvTable(outGames).headers).toEqual([
      ...REQUIRED_HEADERS.games,
      'patch',
    ])
    expect(outGames).not.toContain('extra_col')

    const imported = importSeriesFromCsvFiles([
      { name: 'series.csv', text: outSeries },
      { name: 'games.csv', text: outGames },
      { name: 'rosters.csv', text: outRosters },
    ])
    expect(imported.ok).toBe(true)
    if (imported.ok) {
      expect(imported.value[0]?.games[0]?.patch).toBe('14.10')
    }
  })
})
