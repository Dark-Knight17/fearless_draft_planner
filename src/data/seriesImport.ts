import { parseCsvTable, type CsvRecord } from './csvParser'
import { normalizeChampionName } from './championName'
import {
  DRAFT_ACTION_HEADERS,
  OPTIONAL_HEADERS,
  REQUIRED_HEADERS,
  REQUIRED_TABLE_KINDS,
  type RequiredTableKind,
} from './seriesImportSchema'

export {
  DRAFT_ACTION_HEADERS,
  OPTIONAL_HEADERS,
  REQUIRED_HEADERS,
  REQUIRED_TABLE_KINDS,
  type RequiredTableKind,
}

export interface SelectedCsvFile {
  name: string
  text: string
}

export type ImportTablesError = {
  code: 'MissingTables'
  missingTables: RequiredTableKind[]
}

export type ImportResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: ImportTablesError }

export interface ImportedTeam {
  id: string
  name: string
}

export type ImportedDraftActionType = 'pick' | 'ban'

export interface ImportedDraftAction {
  sequence: number
  teamId: string
  action: ImportedDraftActionType
  champion: string
}

export interface ImportedRosterPick {
  champion: string
  playerId: string
}

export interface ImportedGame {
  gameNumber: number
  finished: boolean
  winnerTeamId: string | null
  picksByTeamId: Readonly<Record<string, readonly string[]>>
  playerPicksByTeamId?: Readonly<
    Record<string, readonly ImportedRosterPick[]>
  >
  patch?: string
  gameId?: string
  draftActions?: readonly ImportedDraftAction[]
}

export interface ImportedSeries {
  id: string
  event: string
  stage: string
  scheduledStart: string
  teamsLabel: string
  teams: readonly [ImportedTeam, ImportedTeam] | null
  games: readonly ImportedGame[]
  validGameCount: number
}

interface RawLolGame {
  gameNumber: number
  finished: boolean
  winnerTeamId: string | null
  team1Id: string
  team1Name: string
  team2Id: string
  team2Name: string
  patch: string | null
  gameId: string | null
}

export function hasDraftActionsTable(
  files: readonly SelectedCsvFile[],
): boolean {
  for (const file of files) {
    const table = parseCsvTable(file.text)
    const headerSet = new Set(table.headers.map((header) => header.trim()))
    if (DRAFT_ACTION_HEADERS.every((column) => headerSet.has(column))) {
      return true
    }
  }
  return false
}

export function importSeriesFromCsvFiles(
  files: readonly SelectedCsvFile[],
): ImportResult<ImportedSeries[]> {
  const recognizedTables = new Map<RequiredTableKind, CsvRecord[]>()
  let draftActionRows: CsvRecord[] | null = null

  for (const file of files) {
    const table = parseCsvTable(file.text)
    const headerSet = new Set(table.headers.map((header) => header.trim()))

    for (const kind of REQUIRED_TABLE_KINDS) {
      if (
        !recognizedTables.has(kind) &&
        REQUIRED_HEADERS[kind].every((column) => headerSet.has(column))
      ) {
        recognizedTables.set(kind, table.rows)
      }
    }

    if (
      draftActionRows === null &&
      DRAFT_ACTION_HEADERS.every((column) => headerSet.has(column))
    ) {
      draftActionRows = table.rows
    }
  }

  const missingTables = REQUIRED_TABLE_KINDS.filter(
    (kind) => !recognizedTables.has(kind),
  )
  if (missingTables.length > 0) {
    return {
      ok: false,
      error: {
        code: 'MissingTables',
        missingTables,
      },
    }
  }

  const seriesRows = recognizedTables.get('series') ?? []
  const gamesRows = recognizedTables.get('games') ?? []
  const rostersRows = recognizedTables.get('rosters') ?? []

  const { picksByGameKey: rosterPicksByGameKey, playerPicksByGameKey } =
    indexLolRosterPicks(rostersRows)
  const gamesBySeriesId = indexLolGames(gamesRows)
  const draftActionsIndex =
    draftActionRows !== null ? indexDraftActions(draftActionRows) : null

  const indexedSeries = seriesRows.map((row, rowIndex) => {
    const id = (row.series_id ?? '').trim()
    const event = (row.event ?? '').trim()
    const stage = (row.stage ?? '').trim()
    const scheduledStart = (row.scheduled_start ?? '').trim()
    const teamsLabel = (row.teams ?? '').trim()

    const rawGames = [...(gamesBySeriesId.get(id) ?? [])].sort(
      (left, right) => left.gameNumber - right.gameNumber,
    )
    const teams = deriveSeriesTeams(rawGames[0])

    const games: ImportedGame[] = rawGames.map((rawGame) => {
      const picksByTeamId: Record<string, readonly string[]> = {}

      if (teams !== null) {
        picksByTeamId[teams[0].id] = []
        picksByTeamId[teams[1].id] = []
      }
      if (rawGame.team1Id.length > 0) {
        picksByTeamId[rawGame.team1Id] = []
      }
      if (rawGame.team2Id.length > 0) {
        picksByTeamId[rawGame.team2Id] = []
      }

      const gamePicks = rosterPicksByGameKey.get(
        makeGameLookupKey(id, rawGame.gameNumber),
      )
      if (gamePicks !== undefined) {
        for (const [teamId, picks] of gamePicks.entries()) {
          picksByTeamId[teamId] = [...picks]
        }
      }

      const gamePlayerPicks = playerPicksByGameKey.get(
        makeGameLookupKey(id, rawGame.gameNumber),
      )
      let playerPicksByTeamId:
        | Record<string, readonly ImportedRosterPick[]>
        | undefined
      if (gamePlayerPicks !== undefined && gamePlayerPicks.size > 0) {
        playerPicksByTeamId = {}
        for (const [teamId, entries] of gamePlayerPicks.entries()) {
          playerPicksByTeamId[teamId] = [...entries]
        }
      }

      const matchedDraftActions =
        draftActionsIndex !== null
          ? matchDraftActionsForGame(
              draftActionsIndex,
              id,
              rawGame.gameId,
              picksByTeamId,
            )
          : undefined

      return {
        gameNumber: rawGame.gameNumber,
        finished: rawGame.finished,
        winnerTeamId: rawGame.winnerTeamId,
        picksByTeamId,
        ...(playerPicksByTeamId !== undefined ? { playerPicksByTeamId } : {}),
        ...(rawGame.patch !== null ? { patch: rawGame.patch } : {}),
        ...(rawGame.gameId !== null ? { gameId: rawGame.gameId } : {}),
        ...(matchedDraftActions !== undefined
          ? { draftActions: matchedDraftActions }
          : {}),
      }
    })

    const series: ImportedSeries = {
      id,
      event,
      stage,
      scheduledStart,
      teamsLabel,
      teams,
      games,
      validGameCount: computeValidGameCount(teams, games),
    }

    return {
      series,
      parsedStartMs: parseTimestampMs(scheduledStart),
      rowIndex,
    }
  })

  indexedSeries.sort((left, right) => {
    if (left.parsedStartMs !== null && right.parsedStartMs !== null) {
      if (right.parsedStartMs !== left.parsedStartMs) {
        return right.parsedStartMs - left.parsedStartMs
      }
      return left.rowIndex - right.rowIndex
    }

    if (left.parsedStartMs !== null) {
      return -1
    }
    if (right.parsedStartMs !== null) {
      return 1
    }

    return left.rowIndex - right.rowIndex
  })

  return {
    ok: true,
    value: indexedSeries.map((entry) => entry.series),
  }
}

function indexLolRosterPicks(rows: readonly CsvRecord[]): {
  picksByGameKey: Map<string, Map<string, string[]>>
  playerPicksByGameKey: Map<string, Map<string, ImportedRosterPick[]>>
} {
  const picksByGameKey = new Map<string, Map<string, string[]>>()
  const playerPicksByGameKey = new Map<
    string,
    Map<string, ImportedRosterPick[]>
  >()

  for (const row of rows) {
    if (!isLolRow(row)) continue
    if ((row.participation_status ?? '').trim().toLowerCase() !== 'active') {
      continue
    }

    const characterName = (row.character_name ?? '').trim()
    if (characterName.length === 0) continue

    const seriesId = (row.series_id ?? '').trim()
    const teamId = (row.team_id ?? '').trim()
    const gameNumber = parseInteger(row.game_number ?? '')
    if (seriesId.length === 0 || teamId.length === 0 || gameNumber === null) {
      continue
    }

    const gameKey = makeGameLookupKey(seriesId, gameNumber)
    let byTeamId = picksByGameKey.get(gameKey)
    if (byTeamId === undefined) {
      byTeamId = new Map<string, string[]>()
      picksByGameKey.set(gameKey, byTeamId)
    }

    let teamPicks = byTeamId.get(teamId)
    if (teamPicks === undefined) {
      teamPicks = []
      byTeamId.set(teamId, teamPicks)
    }

    teamPicks.push(characterName)

    const playerId = (row.player_id ?? '').trim()
    if (playerId.length > 0) {
      let playerByTeam = playerPicksByGameKey.get(gameKey)
      if (playerByTeam === undefined) {
        playerByTeam = new Map<string, ImportedRosterPick[]>()
        playerPicksByGameKey.set(gameKey, playerByTeam)
      }
      let teamPlayerPicks = playerByTeam.get(teamId)
      if (teamPlayerPicks === undefined) {
        teamPlayerPicks = []
        playerByTeam.set(teamId, teamPlayerPicks)
      }
      teamPlayerPicks.push({ champion: characterName, playerId })
    }
  }

  return { picksByGameKey, playerPicksByGameKey }
}

function indexLolGames(rows: readonly CsvRecord[]): Map<string, RawLolGame[]> {
  const bySeriesId = new Map<string, RawLolGame[]>()

  for (const row of rows) {
    if (!isLolRow(row)) continue

    const seriesId = (row.series_id ?? '').trim()
    const gameNumber = parseInteger(row.game_number ?? '')
    if (seriesId.length === 0 || gameNumber === null) {
      continue
    }

    const rawWinner = (row.winner_team_id ?? '').trim()
    const rawPatch = (row.patch ?? '').trim()
    const rawGameId = (row.game_id ?? '').trim()
    const rawGame: RawLolGame = {
      gameNumber,
      finished: (row.finished ?? '').trim().toLowerCase() === 'true',
      winnerTeamId: rawWinner.length > 0 ? rawWinner : null,
      team1Id: (row.team1_id ?? '').trim(),
      team1Name: (row.team1_name ?? '').trim(),
      team2Id: (row.team2_id ?? '').trim(),
      team2Name: (row.team2_name ?? '').trim(),
      patch: rawPatch.length > 0 ? rawPatch : null,
      gameId: rawGameId.length > 0 ? rawGameId : null,
    }

    let seriesGames = bySeriesId.get(seriesId)
    if (seriesGames === undefined) {
      seriesGames = []
      bySeriesId.set(seriesId, seriesGames)
    }
    seriesGames.push(rawGame)
  }

  return bySeriesId
}

function deriveSeriesTeams(
  firstGame: RawLolGame | undefined,
): readonly [ImportedTeam, ImportedTeam] | null {
  if (
    firstGame === undefined ||
    firstGame.team1Id.length === 0 ||
    firstGame.team2Id.length === 0 ||
    firstGame.team1Id === firstGame.team2Id
  ) {
    return null
  }

  return [
    {
      id: firstGame.team1Id,
      name: firstGame.team1Name || firstGame.team1Id,
    },
    {
      id: firstGame.team2Id,
      name: firstGame.team2Name || firstGame.team2Id,
    },
  ]
}

function computeValidGameCount(
  teams: readonly [ImportedTeam, ImportedTeam] | null,
  games: readonly ImportedGame[],
): number {
  if (teams === null) {
    return 0
  }

  const [team1, team2] = teams
  let validCount = 0

  for (let index = 0; index < games.length; index += 1) {
    const game = games[index]
    const nextGame = games[index + 1]
    if (game === undefined || game.gameNumber !== index + 1) {
      break
    }
    if (nextGame !== undefined && nextGame.gameNumber === game.gameNumber) {
      break
    }
    if (!game.finished) {
      break
    }
    if (game.winnerTeamId !== team1.id && game.winnerTeamId !== team2.id) {
      break
    }

    const team1Picks = game.picksByTeamId[team1.id] ?? []
    const team2Picks = game.picksByTeamId[team2.id] ?? []
    if (team1Picks.length !== 5 || team2Picks.length !== 5) {
      break
    }

    validCount += 1
  }

  return validCount
}

function isLolRow(row: CsvRecord): boolean {
  return (row.title ?? '').trim().toLowerCase() === 'lol'
}

function makeGameLookupKey(seriesId: string, gameNumber: number): string {
  return `${seriesId}\u0000${gameNumber}`
}

function parseInteger(raw: string): number | null {
  const trimmed = raw.trim()
  if (!/^-?\d+$/.test(trimmed)) {
    return null
  }

  const parsed = Number(trimmed)
  return Number.isSafeInteger(parsed) ? parsed : null
}

function parseTimestampMs(raw: string): number | null {
  if (raw.length === 0) {
    return null
  }

  const parsed = Date.parse(raw)
  return Number.isNaN(parsed) ? null : parsed
}

interface DraftActionsIndex {
  bySeriesAndGameId: Map<string, ImportedDraftAction[]>
  bySeriesId: Map<string, ImportedDraftAction[][]>
}

function indexDraftActions(rows: readonly CsvRecord[]): DraftActionsIndex {
  const bySeriesAndGameId = new Map<string, ImportedDraftAction[]>()

  for (const row of rows) {
    const seriesId = (row.series_id ?? '').trim()
    const gameId = (row.game_id ?? '').trim()
    const sequence = parseInteger(row.sequence ?? '')
    const teamId = (row.team_id ?? '').trim()
    const rawAction = (row.action ?? '').trim().toLowerCase()
    const champion = (row.champion ?? '').trim()

    if (
      seriesId.length === 0 ||
      gameId.length === 0 ||
      sequence === null ||
      teamId.length === 0 ||
      (rawAction !== 'pick' && rawAction !== 'ban') ||
      champion.length === 0
    ) {
      continue
    }

    const key = `${seriesId}\u0000${gameId}`
    let list = bySeriesAndGameId.get(key)
    if (list === undefined) {
      list = []
      bySeriesAndGameId.set(key, list)
    }

    list.push({
      sequence,
      teamId,
      action: rawAction,
      champion,
    })
  }

  const bySeriesId = new Map<string, ImportedDraftAction[][]>()
  for (const [key, actions] of bySeriesAndGameId.entries()) {
    actions.sort((left, right) => left.sequence - right.sequence)
    const seriesId = key.split('\u0000')[0] ?? ''
    let seriesGames = bySeriesId.get(seriesId)
    if (seriesGames === undefined) {
      seriesGames = []
      bySeriesId.set(seriesId, seriesGames)
    }
    seriesGames.push(actions)
  }

  return { bySeriesAndGameId, bySeriesId }
}

function matchDraftActionsForGame(
  index: DraftActionsIndex,
  seriesId: string,
  gameId: string | null,
  picksByTeamId: Readonly<Record<string, readonly string[]>>,
): ImportedDraftAction[] | undefined {
  if (gameId !== null) {
    const direct = index.bySeriesAndGameId.get(`${seriesId}\u0000${gameId}`)
    if (direct !== undefined) {
      return direct
    }
  }

  const candidates = index.bySeriesId.get(seriesId)
  if (candidates === undefined || candidates.length === 0) {
    return undefined
  }

  for (const actions of candidates) {
    if (draftActionsMatchGamePicks(actions, picksByTeamId)) {
      return actions
    }
  }

  return undefined
}

function draftActionsMatchGamePicks(
  actions: readonly ImportedDraftAction[],
  picksByTeamId: Readonly<Record<string, readonly string[]>>,
): boolean {
  const actionPicksByTeam = new Map<string, string[]>()

  for (const entry of actions) {
    if (entry.action !== 'pick') continue
    let picks = actionPicksByTeam.get(entry.teamId)
    if (picks === undefined) {
      picks = []
      actionPicksByTeam.set(entry.teamId, picks)
    }
    picks.push(normalizeChampionName(entry.champion))
  }

  if (actionPicksByTeam.size === 0) {
    return false
  }

  for (const [teamId, actionPicks] of actionPicksByTeam.entries()) {
    const gamePicks = (picksByTeamId[teamId] ?? []).map(normalizeChampionName)
    if (gamePicks.length !== actionPicks.length) {
      return false
    }
    const sortedAction = [...actionPicks].sort()
    const sortedGame = [...gamePicks].sort()
    for (let i = 0; i < sortedAction.length; i += 1) {
      if (sortedAction[i] !== sortedGame[i]) {
        return false
      }
    }
  }

  return true
}
