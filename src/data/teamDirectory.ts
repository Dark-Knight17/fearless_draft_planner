import type { ImportedSeries } from './seriesImport'
import { parseDateToMs } from './teamTendencies'

export interface ImportedTeamSummary {
  id: string
  name: string
  gameCount: number
  lastPlayedIso: string
  lastPlayedMs: number
}

interface TeamAccumulator {
  id: string
  name: string
  gameCount: number
  lastPlayedMs: number
  lastPlayedIso: string
}

export function buildImportedTeamDirectory(
  allSeries: readonly ImportedSeries[],
): readonly ImportedTeamSummary[] {
  const byId = new Map<string, TeamAccumulator>()

  for (const series of allSeries) {
    const seriesMs = parseDateToMs(series.scheduledStart)
    if (seriesMs === null) {
      continue
    }
    const seriesIso = new Date(seriesMs).toISOString()

    const teamNameById = new Map<string, string>()
    if (series.teams !== null) {
      for (const team of series.teams) {
        const trimmedId = team.id.trim()
        const trimmedName = team.name.trim()
        if (trimmedId.length > 0 && trimmedName.length > 0) {
          teamNameById.set(trimmedId, trimmedName)
        }
      }
    }

    for (const game of series.games) {
      if (!game.finished) {
        continue
      }

      for (const [rawTeamId, picks] of Object.entries(game.picksByTeamId)) {
        const teamId = rawTeamId.trim()
        if (teamId.length === 0 || picks.length === 0) {
          continue
        }

        const resolvedName = teamNameById.get(teamId) ?? teamId
        const existing = byId.get(teamId)
        if (existing === undefined) {
          byId.set(teamId, {
            id: teamId,
            name: resolvedName,
            gameCount: 1,
            lastPlayedMs: seriesMs,
            lastPlayedIso: seriesIso,
          })
        } else {
          existing.gameCount += 1
          if (seriesMs >= existing.lastPlayedMs) {
            existing.lastPlayedMs = seriesMs
            existing.lastPlayedIso = seriesIso
            if (teamNameById.has(teamId)) {
              existing.name = resolvedName
            }
          }
        }
      }
    }
  }

  return [...byId.values()].sort((left, right) => {
    if (right.gameCount !== left.gameCount) {
      return right.gameCount - left.gameCount
    }
    return left.name.localeCompare(right.name, 'en')
  })
}

export function filterImportedTeams(
  directory: readonly ImportedTeamSummary[],
  query: string,
): readonly ImportedTeamSummary[] {
  const trimmed = query.trim().toLowerCase()
  if (trimmed.length === 0) {
    return directory
  }

  const prefixMatches: ImportedTeamSummary[] = []
  const substringMatches: ImportedTeamSummary[] = []

  for (const team of directory) {
    const lowerName = team.name.toLowerCase()
    if (lowerName.startsWith(trimmed)) {
      prefixMatches.push(team)
    } else if (lowerName.includes(trimmed)) {
      substringMatches.push(team)
    }
  }

  return [...prefixMatches, ...substringMatches]
}
