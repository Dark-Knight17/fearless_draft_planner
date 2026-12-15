import type { Champion } from '../data/championParser'
import type { ChampionNameResolver } from '../data/championResolver'
import type { ImportedSeries } from '../data/seriesImport'
import {
  hasAnyLinkedTeam,
  normalizeLinkedTeamIds,
  type LinkedTeamIds,
} from '../data/seriesStorage'
import { buildImportedTeamDirectory } from '../data/teamDirectory'
import {
  getLatestPatchInDataset,
  getMostRecentRosterForTeam,
  getSelectedSeriesPatch,
  getSeriesCutoffMs,
  getStartingPlayerIdsForTeam,
  getTendencyWindowMode,
  hasImportedDraftActions,
  inferPlayerRoles,
  type InferredPlayerRoles,
  type TendencyTimeWindow,
  type TendencyWindowMode,
} from '../data/teamTendencies'
import type { Team } from '../engine/types'

export interface ScoutingFilterState {
  window: TendencyTimeWindow
  currentRosterOnly: boolean
}

export const DEFAULT_SCOUTING_FILTER: ScoutingFilterState = {
  window: 'all',
  currentRosterOnly: false,
}

export type ScoutingFilterAction =
  | { type: 'setWindow'; window: TendencyTimeWindow }
  | { type: 'setCurrentRosterOnly'; currentRosterOnly: boolean }
  | { type: 'toggleCurrentRosterOnly' }

export function scoutingFilterReducer(
  state: ScoutingFilterState,
  action: ScoutingFilterAction,
): ScoutingFilterState {
  switch (action.type) {
    case 'setWindow':
      return state.window === action.window
        ? state
        : { ...state, window: action.window }
    case 'setCurrentRosterOnly':
      return state.currentRosterOnly === action.currentRosterOnly
        ? state
        : { ...state, currentRosterOnly: action.currentRosterOnly }
    case 'toggleCurrentRosterOnly':
      return { ...state, currentRosterOnly: !state.currentRosterOnly }
  }
}

const PATCH_WINDOWS: ReadonlySet<TendencyTimeWindow> = new Set([
  'same-patch',
  'last-3-patches',
  'all',
])

const DATE_WINDOWS: ReadonlySet<TendencyTimeWindow> = new Set([
  'last-3-months',
  'last-6-months',
  'all',
])

export function resolveEffectiveScoutingWindow(
  window: TendencyTimeWindow,
  mode: TendencyWindowMode,
): TendencyTimeWindow {
  const allowed = mode === 'patch' ? PATCH_WINDOWS : DATE_WINDOWS
  return allowed.has(window) ? window : 'all'
}

export type TeamLinkResolution =
  | { status: 'unlinked' }
  | { status: 'no-data'; teamId: string }
  | { status: 'not-found'; teamId: string }
  | {
      status: 'ready'
      teamId: string
      datasetTeamName: string
      startingPlayerIds: readonly string[]
    }

export interface SeriesScoutingContext {
  mode: 'fresh' | 'forked'
  dataLoaded: boolean
  hasDraftActions: boolean
  allSeries: readonly ImportedSeries[]
  importedSeries: ImportedSeries | null
  cutoffMs: number | null
  selectedPatch: string | null
  windowMode: TendencyWindowMode
  teams: Readonly<Record<Team, TeamLinkResolution>>
  hasAnyLink: boolean
  inferredPlayerRoles: InferredPlayerRoles
  resolver: ChampionNameResolver | null
}

/** @deprecated Alias kept for existing callers/tests during transition. */
export type LinkedScoutingContext = SeriesScoutingContext

const EMPTY_INFERRED_ROLES: InferredPlayerRoles = new Map()

export function buildSeriesScoutingContext(options: {
  allSeries: readonly ImportedSeries[]
  hasDraftActions?: boolean
  linkedTeamIds: LinkedTeamIds | null | undefined
  forkedImportedSeries: ImportedSeries | null
  resolver: ChampionNameResolver | null
  championsById: ReadonlyMap<string, Champion>
}): SeriesScoutingContext {
  const normalizedLinks = normalizeLinkedTeamIds(options.linkedTeamIds)
  const hasAnyLink = hasAnyLinkedTeam(normalizedLinks)
  const dataLoaded = options.allSeries.length > 0
  const forkedSeries = options.forkedImportedSeries
  const mode: 'fresh' | 'forked' = forkedSeries !== null ? 'forked' : 'fresh'

  const directoryById = new Map(
    dataLoaded
      ? buildImportedTeamDirectory(options.allSeries).map((entry) => [
          entry.id,
          entry,
        ])
      : [],
  )

  let cutoffMs: number | null
  let selectedPatch: string | null
  let windowMode: TendencyWindowMode

  if (forkedSeries !== null) {
    cutoffMs = getSeriesCutoffMs(forkedSeries)
    selectedPatch = getSelectedSeriesPatch(forkedSeries)
    windowMode = getTendencyWindowMode(forkedSeries)
  } else {
    cutoffMs = null
    selectedPatch = dataLoaded
      ? getLatestPatchInDataset(options.allSeries)
      : null
    windowMode = selectedPatch !== null ? 'patch' : 'date'
  }

  function resolveTeam(side: Team): TeamLinkResolution {
    const teamId = normalizedLinks[side]
    if (teamId === undefined) {
      return { status: 'unlinked' }
    }
    if (!dataLoaded) {
      return { status: 'no-data', teamId }
    }

    const entry = directoryById.get(teamId)
    if (entry === undefined) {
      return { status: 'not-found', teamId }
    }

    const forkedStarters =
      forkedSeries !== null
        ? getStartingPlayerIdsForTeam(forkedSeries, teamId)
        : []
    const startingPlayerIds =
      forkedStarters.length > 0
        ? forkedStarters
        : getMostRecentRosterForTeam(options.allSeries, teamId)

    return {
      status: 'ready',
      teamId,
      datasetTeamName: entry.name,
      startingPlayerIds,
    }
  }

  const teams: Record<Team, TeamLinkResolution> = {
    team1: resolveTeam('team1'),
    team2: resolveTeam('team2'),
  }

  const inferredPlayerRoles =
    dataLoaded &&
    (teams.team1.status === 'ready' || teams.team2.status === 'ready')
      ? inferPlayerRoles(options.allSeries, {
          resolver: options.resolver,
          championsById: options.championsById,
        })
      : EMPTY_INFERRED_ROLES

  const hasDraftActions =
    options.hasDraftActions ??
    (dataLoaded ? hasImportedDraftActions(options.allSeries) : false)

  return {
    mode,
    dataLoaded,
    hasDraftActions,
    allSeries: options.allSeries,
    importedSeries: forkedSeries,
    cutoffMs,
    selectedPatch,
    windowMode,
    teams,
    hasAnyLink,
    inferredPlayerRoles,
    resolver: options.resolver,
  }
}

export function buildLinkedScoutingContext(
  allSeries: readonly ImportedSeries[],
  forkedImportedSeries: ImportedSeries | null,
  options: {
    resolver: ChampionNameResolver | null
    championsById: ReadonlyMap<string, Champion>
  },
): SeriesScoutingContext | null {
  if (
    forkedImportedSeries === null ||
    allSeries.length === 0 ||
    forkedImportedSeries.teams === null
  ) {
    return null
  }

  const cutoffMs = getSeriesCutoffMs(forkedImportedSeries)
  if (cutoffMs === null) {
    return null
  }

  const [team1, team2] = forkedImportedSeries.teams
  return buildSeriesScoutingContext({
    allSeries,
    linkedTeamIds: { team1: team1.id, team2: team2.id },
    forkedImportedSeries,
    resolver: options.resolver,
    championsById: options.championsById,
  })
}
