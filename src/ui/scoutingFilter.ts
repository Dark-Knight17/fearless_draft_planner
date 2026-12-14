import type { Champion } from '../data/championParser'
import type { ChampionNameResolver } from '../data/championResolver'
import type { ImportedSeries } from '../data/seriesImport'
import {
  getSelectedSeriesPatch,
  getSeriesCutoffMs,
  getStartingPlayerIdsForTeam,
  getTendencyWindowMode,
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

export interface LinkedScoutingContext {
  allSeries: readonly ImportedSeries[]
  importedSeries: ImportedSeries
  teamIds: Readonly<Record<Team, string>>
  cutoffMs: number
  selectedPatch: string | null
  windowMode: TendencyWindowMode
  startingPlayerIds: Readonly<Record<Team, readonly string[]>>
  inferredPlayerRoles: InferredPlayerRoles
  resolver: ChampionNameResolver | null
}

export function buildLinkedScoutingContext(
  allSeries: readonly ImportedSeries[],
  forkedImportedSeries: ImportedSeries | null,
  options: {
    resolver: ChampionNameResolver | null
    championsById: ReadonlyMap<string, Champion>
  },
): LinkedScoutingContext | null {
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
  const inferredPlayerRoles = inferPlayerRoles(allSeries, {
    resolver: options.resolver,
    championsById: options.championsById,
  })

  return {
    allSeries,
    importedSeries: forkedImportedSeries,
    teamIds: {
      team1: team1.id,
      team2: team2.id,
    },
    cutoffMs,
    selectedPatch: getSelectedSeriesPatch(forkedImportedSeries),
    windowMode: getTendencyWindowMode(forkedImportedSeries),
    startingPlayerIds: {
      team1: getStartingPlayerIdsForTeam(forkedImportedSeries, team1.id),
      team2: getStartingPlayerIdsForTeam(forkedImportedSeries, team2.id),
    },
    inferredPlayerRoles,
    resolver: options.resolver,
  }
}
