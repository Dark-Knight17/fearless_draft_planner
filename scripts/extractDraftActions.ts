import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'
import { parseCsvTable, type CsvRecord } from '../src/data/csvParser.ts'
import { normalizeChampionName } from '../src/data/championName.ts'
import { DRAFT_ACTION_HEADERS } from '../src/data/seriesImportSchema.ts'
import {
  isPathInsideProject,
  PROJECT_ROOT,
  serializeCsvTable,
} from './trimHostedData.ts'

export type DraftActionType = 'pick' | 'ban'

export interface ExtractedDraftAction {
  seriesId: string
  gameId: string
  sequence: number
  teamId: string
  action: DraftActionType
  champion: string
}

export interface ExtractDraftActionsSummary {
  fileName: string
  gamesChecked: number
  gamesPassed: number
  gamesFailed: number
  rowCount: number
  byteSize: number
}

export const DRAFT_ACTIONS_FILE_NAME = 'draft_actions.csv'

interface CsvGameEntry {
  seriesId: string
  gameId: string
  gameNumber: number
}

interface FeedEventDraftAction {
  sequenceNumber?: unknown
  type?: unknown
  drafter?: { id?: unknown }
  draftable?: { name?: unknown }
}

interface FeedEventDeltaGame {
  id?: unknown
  draftActions?: unknown
}

interface FeedEvent {
  type?: unknown
  actor?: { id?: unknown }
  target?: { state?: { name?: unknown } }
  seriesStateDelta?: { games?: unknown }
}

interface FeedEnvelope {
  seriesId?: unknown
  events?: unknown
}

function normalizeForComparison(filePath: string): string {
  const resolved = path.resolve(filePath)
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

function findDirectoryWithFile(
  candidates: readonly string[],
  predicate: (dir: string) => boolean,
): string | null {
  const seen = new Set<string>()
  for (const candidate of candidates) {
    const resolved = path.resolve(candidate)
    if (seen.has(resolved)) continue
    seen.add(resolved)
    if (
      fs.existsSync(resolved) &&
      fs.statSync(resolved).isDirectory() &&
      predicate(resolved)
    ) {
      return resolved
    }
  }
  return null
}

function hasFile(dir: string, fileName: string): boolean {
  const fullPath = path.join(dir, fileName)
  return fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()
}

function listFeedFiles(dir: string): string[] {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    return []
  }

  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        (entry.name.toLowerCase().endsWith('.jsonl.zst') ||
          entry.name.toLowerCase().endsWith('.jsonl')),
    )
    .map((entry) => path.join(dir, entry.name))
    .sort((left, right) => left.localeCompare(right))
}

function indexLolCsvGames(rows: readonly CsvRecord[]): CsvGameEntry[] {
  const games: CsvGameEntry[] = []

  for (const row of rows) {
    if ((row.title ?? '').trim().toLowerCase() !== 'lol') continue
    const seriesId = (row.series_id ?? '').trim()
    const gameId = (row.game_id ?? '').trim()
    const gameNumber = Number((row.game_number ?? '').trim())
    if (
      seriesId.length === 0 ||
      gameId.length === 0 ||
      !Number.isInteger(gameNumber)
    ) {
      continue
    }
    games.push({ seriesId, gameId, gameNumber })
  }

  return games
}

function indexLolRosterPicksByGameId(
  rows: readonly CsvRecord[],
): Map<string, Map<string, string[]>> {
  const byGameId = new Map<string, Map<string, string[]>>()

  for (const row of rows) {
    if ((row.title ?? '').trim().toLowerCase() !== 'lol') continue
    if ((row.participation_status ?? '').trim().toLowerCase() !== 'active') {
      continue
    }

    const gameId = (row.game_id ?? '').trim()
    const teamId = (row.team_id ?? '').trim()
    const characterName = (row.character_name ?? '').trim()
    if (
      gameId.length === 0 ||
      teamId.length === 0 ||
      characterName.length === 0
    ) {
      continue
    }

    let byTeam = byGameId.get(gameId)
    if (byTeam === undefined) {
      byTeam = new Map<string, string[]>()
      byGameId.set(gameId, byTeam)
    }

    let picks = byTeam.get(teamId)
    if (picks === undefined) {
      picks = []
      byTeam.set(teamId, picks)
    }

    picks.push(normalizeChampionName(characterName))
  }

  return byGameId
}

export function extractDraftActionsFromJsonlText(
  text: string,
  byGameId: Map<string, Map<number, ExtractedDraftAction>>,
): void {
  const lines = text.split(/\r?\n/)

  for (const line of lines) {
    if (line.length === 0) continue
    if (
      !line.includes('team-banned-character') &&
      !line.includes('team-picked-character')
    ) {
      continue
    }

    let envelope: FeedEnvelope
    try {
      envelope = JSON.parse(line) as FeedEnvelope
    } catch {
      continue
    }

    const seriesId = String(envelope.seriesId ?? '').trim()
    const events = Array.isArray(envelope.events)
      ? (envelope.events as FeedEvent[])
      : []

    for (const ev of events) {
      if (
        ev.type !== 'team-banned-character' &&
        ev.type !== 'team-picked-character'
      ) {
        continue
      }

      const fallbackAction: DraftActionType =
        ev.type === 'team-banned-character' ? 'ban' : 'pick'
      const fallbackTeamId = String(ev.actor?.id ?? '').trim()
      const fallbackChampion = String(ev.target?.state?.name ?? '').trim()

      const deltaGames = Array.isArray(ev.seriesStateDelta?.games)
        ? (ev.seriesStateDelta.games as FeedEventDeltaGame[])
        : []

      for (const deltaGame of deltaGames) {
        const gameId = String(deltaGame.id ?? '').trim()
        if (gameId.length === 0) continue

        const actions = Array.isArray(deltaGame.draftActions)
          ? (deltaGame.draftActions as FeedEventDraftAction[])
          : []

        for (const rawAction of actions) {
          const sequence = Number(rawAction.sequenceNumber)
          if (!Number.isInteger(sequence)) continue

          const rawType = String(rawAction.type ?? fallbackAction)
            .trim()
            .toLowerCase()
          if (rawType !== 'ban' && rawType !== 'pick') continue

          const teamId = String(
            rawAction.drafter?.id ?? fallbackTeamId,
          ).trim()
          const champion = String(
            rawAction.draftable?.name ?? fallbackChampion,
          ).trim()

          let bySequence = byGameId.get(gameId)
          if (bySequence === undefined) {
            bySequence = new Map<number, ExtractedDraftAction>()
            byGameId.set(gameId, bySequence)
          }

          bySequence.set(sequence, {
            seriesId,
            gameId,
            sequence,
            teamId,
            action: rawType,
            champion,
          })
        }
      }
    }
  }
}

export function validateGameDraftActions(
  seriesId: string,
  gameId: string,
  bySequence: ReadonlyMap<number, ExtractedDraftAction> | undefined,
  rosterPicksByTeam: ReadonlyMap<string, readonly string[]> | undefined,
): ExtractedDraftAction[] | null {
  if (bySequence === undefined || bySequence.size !== 20) {
    return null
  }

  let banCount = 0
  let pickCount = 0
  const ordered: ExtractedDraftAction[] = []
  const feedPicksByTeam = new Map<string, string[]>()

  for (let sequence = 1; sequence <= 20; sequence += 1) {
    const entry = bySequence.get(sequence)
    if (
      entry === undefined ||
      entry.teamId.length === 0 ||
      entry.champion.length === 0
    ) {
      return null
    }

    if (entry.action === 'ban') {
      banCount += 1
    } else if (entry.action === 'pick') {
      pickCount += 1
      let picks = feedPicksByTeam.get(entry.teamId)
      if (picks === undefined) {
        picks = []
        feedPicksByTeam.set(entry.teamId, picks)
      }
      picks.push(normalizeChampionName(entry.champion))
    } else {
      return null
    }

    ordered.push({
      ...entry,
      seriesId: seriesId || entry.seriesId,
      gameId,
    })
  }

  if (banCount !== 10 || pickCount !== 10) {
    return null
  }

  if (
    rosterPicksByTeam === undefined ||
    rosterPicksByTeam.size !== feedPicksByTeam.size
  ) {
    return null
  }

  for (const [teamId, feedPicks] of feedPicksByTeam.entries()) {
    const rosterPicks = rosterPicksByTeam.get(teamId)
    if (rosterPicks === undefined || rosterPicks.length !== feedPicks.length) {
      return null
    }

    const sortedFeed = [...feedPicks].sort()
    const sortedRoster = [...rosterPicks].sort()
    for (let index = 0; index < sortedFeed.length; index += 1) {
      if (sortedFeed[index] !== sortedRoster[index]) {
        return null
      }
    }
  }

  return ordered
}

function readFeedFileAsText(filePath: string): string {
  const bytes = fs.readFileSync(filePath)
  if (filePath.toLowerCase().endsWith('.zst')) {
    return zlib.zstdDecompressSync(bytes).toString('utf8')
  }
  return bytes.toString('utf8')
}

export function extractDraftActionsFromDirectory(
  inputDir: string,
  outputDir: string,
  projectRoot: string = PROJECT_ROOT,
): ExtractDraftActionsSummary {
  if (isPathInsideProject(outputDir, projectRoot)) {
    throw new Error(
      'Refusing to write draft_actions.csv inside the project directory. Choose an output folder outside this repository.',
    )
  }

  const resolvedInput = path.resolve(inputDir)
  if (
    !fs.existsSync(resolvedInput) ||
    !fs.statSync(resolvedInput).isDirectory()
  ) {
    throw new Error('Input folder does not exist or is not a directory.')
  }

  const metaDir = findDirectoryWithFile(
    [resolvedInput, path.join(resolvedInput, 'meta')],
    (dir) => hasFile(dir, 'games.csv') && hasFile(dir, 'rosters.csv'),
  )
  if (metaDir === null) {
    throw new Error(
      'Could not find games.csv and rosters.csv in the input folder or its meta/ subfolder.',
    )
  }

  const lolDir = findDirectoryWithFile(
    [
      path.join(resolvedInput, 'lol'),
      path.resolve(metaDir, '..', 'lol'),
      resolvedInput,
    ],
    (dir) => listFeedFiles(dir).length > 0,
  )
  if (lolDir === null) {
    throw new Error(
      'Could not find any .jsonl or .jsonl.zst event feed files in the lol/ folder.',
    )
  }

  const gamesTable = parseCsvTable(
    fs.readFileSync(path.join(metaDir, 'games.csv'), 'utf8'),
  )
  const rostersTable = parseCsvTable(
    fs.readFileSync(path.join(metaDir, 'rosters.csv'), 'utf8'),
  )

  const csvGames = indexLolCsvGames(gamesTable.rows)
  const rosterPicksByGameId = indexLolRosterPicksByGameId(rostersTable.rows)

  const feedByGameId = new Map<string, Map<number, ExtractedDraftAction>>()
  for (const feedFile of listFeedFiles(lolDir)) {
    const text = readFeedFileAsText(feedFile)
    extractDraftActionsFromJsonlText(text, feedByGameId)
  }

  const sortedCsvGames = [...csvGames].sort(
    (left, right) =>
      left.seriesId.localeCompare(right.seriesId) ||
      left.gameNumber - right.gameNumber ||
      left.gameId.localeCompare(right.gameId),
  )

  let gamesPassed = 0
  let gamesFailed = 0
  const outputRows: string[][] = []

  for (const game of sortedCsvGames) {
    const validated = validateGameDraftActions(
      game.seriesId,
      game.gameId,
      feedByGameId.get(game.gameId),
      rosterPicksByGameId.get(game.gameId),
    )

    if (validated === null) {
      gamesFailed += 1
      continue
    }

    gamesPassed += 1
    for (const action of validated) {
      outputRows.push([
        action.seriesId,
        action.gameId,
        String(action.sequence),
        action.teamId,
        action.action,
        action.champion,
      ])
    }
  }

  const csvText = serializeCsvTable(DRAFT_ACTION_HEADERS, outputRows)
  const resolvedOutput = path.resolve(outputDir)
  fs.mkdirSync(resolvedOutput, { recursive: true })
  fs.writeFileSync(
    path.join(resolvedOutput, DRAFT_ACTIONS_FILE_NAME),
    csvText,
    'utf8',
  )

  return {
    fileName: DRAFT_ACTIONS_FILE_NAME,
    gamesChecked: sortedCsvGames.length,
    gamesPassed,
    gamesFailed,
    rowCount: outputRows.length,
    byteSize: Buffer.byteLength(csvText, 'utf8'),
  }
}

function isDirectCliRun(): boolean {
  const entryScript = process.argv[1]
  if (entryScript === undefined) {
    return false
  }
  return (
    normalizeForComparison(path.resolve(entryScript)) ===
    normalizeForComparison(path.resolve(fileURLToPath(import.meta.url)))
  )
}

function runCli(): void {
  const [inputDir, outputDir] = process.argv.slice(2)
  if (
    inputDir === undefined ||
    outputDir === undefined ||
    process.argv.length !== 4
  ) {
    process.stderr.write(
      'Usage: node scripts/extractDraftActions.ts <input folder> <output folder>\n',
    )
    process.exitCode = 1
    return
  }

  try {
    const summary = extractDraftActionsFromDirectory(inputDir, outputDir)
    process.stdout.write(
      `${summary.fileName}: ${summary.gamesPassed} passed, ${summary.gamesFailed} failed (${summary.gamesChecked} checked), ${summary.rowCount} rows, ${summary.byteSize} bytes\n`,
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    process.stderr.write(`Error: ${message}\n`)
    process.exitCode = 1
  }
}

if (isDirectCliRun()) {
  runCli()
}
