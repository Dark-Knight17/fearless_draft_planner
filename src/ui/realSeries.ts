import { normalizeChampionName } from '../data/championName'
import type { ForkSeriesError } from '../data/seriesFork'
import type { ImportedGame, ImportedSeries } from '../data/seriesImport'

export interface RealSeriesFilters {
  event: string | null
  query: string
  completeOnly: boolean
}

export function listEvents(
  importedSeries: readonly ImportedSeries[],
): string[] {
  const distinctEvents = new Set<string>()

  for (const series of importedSeries) {
    const trimmed = series.event.trim()
    if (trimmed.length > 0) {
      distinctEvents.add(trimmed)
    }
  }

  return [...distinctEvents].sort((left, right) =>
    left.localeCompare(right, 'en'),
  )
}

export function isCompleteImportedSeries(series: ImportedSeries): boolean {
  return (
    series.teams !== null &&
    series.games.length > 0 &&
    series.validGameCount === series.games.length
  )
}

export function filterImportedSeries(
  importedSeries: readonly ImportedSeries[],
  filters: RealSeriesFilters,
): ImportedSeries[] {
  const activeEvent =
    filters.event !== null && filters.event.trim().length > 0
      ? filters.event.trim()
      : null
  const normalizedQuery = normalizeChampionName(filters.query)

  return importedSeries.filter((series) => {
    if (activeEvent !== null && series.event.trim() !== activeEvent) {
      return false
    }

    if (filters.completeOnly && !isCompleteImportedSeries(series)) {
      return false
    }

    if (
      normalizedQuery.length > 0 &&
      !matchesSeriesTeamQuery(series, normalizedQuery)
    ) {
      return false
    }

    return true
  })
}

function matchesSeriesTeamQuery(
  series: ImportedSeries,
  normalizedQuery: string,
): boolean {
  if (series.teams !== null) {
    if (
      normalizeChampionName(series.teams[0].name).includes(normalizedQuery) ||
      normalizeChampionName(series.teams[1].name).includes(normalizedQuery)
    ) {
      return true
    }
  }

  return normalizeChampionName(series.teamsLabel).includes(normalizedQuery)
}

export function formatForkError(error: ForkSeriesError): string {
  switch (error.code) {
    case 'UnknownChampions': {
      if (error.names.length === 0) {
        return 'Could not match all champion names in the selected games.'
      }

      const shownNames = error.names.slice(0, 5)
      const remainingCount = error.names.length - shownNames.length
      const suffix = remainingCount > 0 ? ` and ${remainingCount} more` : ''
      return `Could not match champion names: ${shownNames.join(', ')}${suffix}.`
    }

    case 'InvalidForkPoint':
      return 'The selected game cannot be used as a fork point because earlier game data is incomplete.'

    case 'SeriesAlreadyOver':
      return 'The series has already ended after the selected game, so there is no next game to draft.'

    case 'EngineRejected': {
      const { engineError } = error
      switch (engineError.code) {
        case 'ChampionLocked':
          return `Cannot fork series because ${engineError.championId} was picked in more than one game.`
        case 'DuplicateInGame':
          return `Cannot fork series because ${engineError.championId} appears more than once in the same game.`
        case 'WrongPickCount':
          return 'Cannot fork series because a recorded game does not have 5 picks per team.'
        case 'WrongBanCount':
          return 'Cannot fork series because a recorded game exceeds the 5-ban limit.'
        case 'WrongGameNumber':
          return 'Cannot fork series because the recorded game numbers are out of sequence.'
        case 'SeriesOver':
          return 'Cannot fork series because a game was recorded after the series had already ended.'
        case 'InvalidSeries':
          return 'Cannot fork series because the imported series configuration is invalid.'
        default: {
          const exhaustiveEngineError: never = engineError
          return exhaustiveEngineError
        }
      }
    }

    default: {
      const exhaustiveError: never = error
      return exhaustiveError
    }
  }
}

export function formatSeriesSheetTitle(series: ImportedSeries): string {
  if (series.teams !== null) {
    return `${series.teams[0].name} vs ${series.teams[1].name}`
  }

  const trimmedLabel = series.teamsLabel.trim()
  return trimmedLabel.length > 0 ? trimmedLabel : 'Teams unavailable'
}

export function formatSeriesSheetSubtitle(series: ImportedSeries): string {
  const eventLabel = series.event.trim() || 'Unknown event'
  const stageLabel = series.stage.trim() || 'Stage unavailable'
  return `${eventLabel} · ${stageLabel}`
}

export function formatLoadedFilesSummary(
  seriesCount: number,
  hasDraftActions: boolean = false,
): string {
  return hasDraftActions
    ? `4 CSV files loaded · ${seriesCount} series`
    : '3 CSV files loaded · bans not loaded'
}

export function formatLoadedFilesAnnouncement(
  seriesCount: number,
  hasDraftActions: boolean = false,
): string {
  return hasDraftActions
    ? `4 CSV files loaded. ${seriesCount} series.`
    : '3 CSV files loaded. Bans not loaded.'
}

export type GameRowHeaderMeta =
  | {
      kind: 'team1' | 'team2'
      gamePrefix: string
      winnerName: string
      suffix: 'won'
    }
  | {
      kind: 'warning'
      gamePrefix: string
      statusText: 'Unfinished' | 'Winner missing'
    }

export function getGameRowHeaderMeta(
  series: ImportedSeries,
  game: ImportedGame,
): GameRowHeaderMeta {
  const gamePrefix = `Game ${game.gameNumber} ·`

  if (!game.finished) {
    return {
      kind: 'warning',
      gamePrefix,
      statusText: 'Unfinished',
    }
  }

  if (series.teams !== null) {
    if (game.winnerTeamId === series.teams[0].id) {
      return {
        kind: 'team1',
        gamePrefix,
        winnerName: series.teams[0].name,
        suffix: 'won',
      }
    }
    if (game.winnerTeamId === series.teams[1].id) {
      return {
        kind: 'team2',
        gamePrefix,
        winnerName: series.teams[1].name,
        suffix: 'won',
      }
    }
  }

  return {
    kind: 'warning',
    gamePrefix,
    statusText: 'Winner missing',
  }
}

export const SERIES_PAGE_SIZE = 50

export function getVisibleSeriesCount(
  totalFilteredCount: number,
  loadedBatches: number,
  pageSize = SERIES_PAGE_SIZE,
): number {
  if (totalFilteredCount <= 0 || pageSize <= 0) {
    return 0
  }

  const normalizedBatches = Math.max(1, Math.floor(loadedBatches))
  return Math.min(totalFilteredCount, normalizedBatches * pageSize)
}

export function formatSeriesCountLine(
  visibleCount: number,
  totalCount: number,
): string {
  const safeTotal = Math.max(0, totalCount)
  const safeVisible = Math.min(safeTotal, Math.max(0, visibleCount))

  if (safeVisible >= safeTotal) {
    return `All ${safeTotal} series shown`
  }

  return `Showing ${safeVisible} of ${safeTotal} series`
}

export function getSeriesRowKeys(
  seriesList: readonly ImportedSeries[],
): string[] {
  const seenCounts = new Map<string, number>()

  return seriesList.map((series, index) => {
    const rawId = series.id.trim()
    if (rawId.length === 0) {
      return `missing-id-${index}`
    }

    const previousCount = seenCounts.get(rawId) ?? 0
    seenCounts.set(rawId, previousCount + 1)

    return previousCount === 0 ? rawId : `${rawId}-dup-${previousCount}`
  })
}

export const LOAD_AHEAD_VIEWPORT_MULTIPLIER = 2

export interface ShouldLoadMoreSeriesInput {
  renderedCount: number
  filteredCount: number
  sentinelDistance: number
  viewportHeight: number
}

export function shouldLoadMoreSeries({
  renderedCount,
  filteredCount,
  sentinelDistance,
  viewportHeight,
}: ShouldLoadMoreSeriesInput): boolean {
  if (
    !Number.isFinite(renderedCount) ||
    !Number.isFinite(filteredCount) ||
    !Number.isFinite(sentinelDistance) ||
    !Number.isFinite(viewportHeight)
  ) {
    return false
  }

  if (filteredCount <= 0 || renderedCount >= filteredCount) {
    return false
  }

  const threshold =
    Math.max(0, viewportHeight) * LOAD_AHEAD_VIEWPORT_MULTIPLIER
  return sentinelDistance <= threshold
}

export function formatForkPointOptionLabel(gameNumber: number): string {
  return `After game ${gameNumber}`
}



