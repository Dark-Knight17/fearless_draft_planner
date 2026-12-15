import type { Champion } from '../data/championParser'
import {
  aggregateTeamTendencies,
  getVsTeamDelta,
  MIN_GAMES_FOR_WIN_RATE,
  MIN_SHARED_STARTING_PLAYERS,
  type TeamTendenciesResult,
  type TeamTendencyRow,
  type TendencyTimeWindow,
  type TendencyWindowMode,
  type VsTeamDelta,
} from '../data/teamTendencies'
import type { Team } from '../engine/types'
import type { Role } from './poolBoard'
import {
  resolveEffectiveScoutingWindow,
  type ScoutingFilterState,
  type SeriesScoutingContext,
} from './scoutingFilter'

export type PickerRoleScope = 'cell-role' | 'all-roles'
export type PickerSortMode = 'most-played' | 'win-rate' | 'name'

export const MIN_OPPONENT_TAG_GAMES = 3

export interface PickerChampionEntry {
  champion: Champion
  stat: TeamTendencyRow | null
  delta: VsTeamDelta | null
}

export interface PickerChampionGroups {
  played: PickerChampionEntry[]
  unplayed: PickerChampionEntry[]
}

export function splitPickerChampionEntries(
  entries: readonly PickerChampionEntry[],
): PickerChampionGroups {
  const played: PickerChampionEntry[] = []
  const unplayed: PickerChampionEntry[] = []
  for (const entry of entries) {
    if (entry.stat !== null) {
      played.push(entry)
    } else {
      unplayed.push(entry)
    }
  }
  return { played, unplayed }
}

export function formatPlayedGroupHeading(
  roleScope: PickerRoleScope,
  cellRole: Role,
): string {
  return roleScope === 'cell-role'
    ? `Recorded games in ${cellRole}`
    : 'Recorded games in this window'
}

export function formatUnplayedGroupHeading(
  roleScope: PickerRoleScope,
  cellRole: Role,
): string {
  return roleScope === 'cell-role'
    ? `No recorded games in ${cellRole}`
    : 'No recorded games in this window'
}

export function formatPickerDeltaDisplay(delta: VsTeamDelta): string {
  return delta.kind === 'neutral' ? delta.display : `${delta.display} pts`
}

export interface PickerSummarySegment {
  text: string
  srText?: string
}

export function getWindowSummarySegment(
  window: TendencyTimeWindow,
  mode: TendencyWindowMode,
): PickerSummarySegment {
  const effective = resolveEffectiveScoutingWindow(window, mode)
  switch (effective) {
    case 'same-patch':
      return { text: 'Same patch' }
    case 'last-3-patches':
      return { text: 'Last 3', srText: 'Last 3 patches' }
    case 'last-3-months':
      return { text: 'Last 3 months' }
    case 'last-6-months':
      return { text: 'Last 6 months' }
    case 'all':
      return { text: mode === 'patch' ? 'All patches' : 'All dates' }
  }
}

export function getWindowSummaryLabel(
  window: TendencyTimeWindow,
  mode: TendencyWindowMode,
): string {
  return getWindowSummarySegment(window, mode).text
}

export function formatPickerStatsSummarySegments(options: {
  window: TendencyTimeWindow
  windowMode: TendencyWindowMode
  currentRosterActive: boolean
  roleScope: PickerRoleScope
  cellRole: Role
}): readonly PickerSummarySegment[] {
  const segments: PickerSummarySegment[] = [
    getWindowSummarySegment(options.window, options.windowMode),
  ]
  if (options.currentRosterActive) {
    segments.push({ text: 'Current roster' })
  }
  segments.push({
    text: options.roleScope === 'cell-role' ? options.cellRole : 'All roles',
  })
  return segments
}

export function formatPickerStatsSummary(options: {
  window: TendencyTimeWindow
  windowMode: TendencyWindowMode
  currentRosterActive: boolean
  roleScope: PickerRoleScope
  cellRole: Role
}): string {
  return formatPickerStatsSummarySegments(options)
    .map((segment) => segment.text)
    .join(' · ')
}

export function formatPickerStatsSrText(
  row: TeamTendencyRow,
  delta: VsTeamDelta | null,
): string {
  const losses = Math.max(0, row.games - row.wins)
  const gameWord = row.games === 1 ? 'game' : 'games'
  const winWord = row.wins === 1 ? 'win' : 'wins'
  const lossWord = losses === 1 ? 'loss' : 'losses'
  const parts = [
    `${row.games} ${gameWord}`,
    `${row.wins} ${winWord} ${losses} ${lossWord}`,
  ]
  if (delta !== null) {
    parts.push(delta.srText)
  }
  return `, ${parts.join(', ')}`
}

export function isTeamReadyInScouting(
  context: SeriesScoutingContext | null | undefined,
  team: Team,
): boolean {
  return context?.teams[team].status === 'ready'
}

export function isOpponentReadyInScouting(
  context: SeriesScoutingContext | null | undefined,
  activeTeam: Team,
): boolean {
  const opponentTeam: Team = activeTeam === 'team1' ? 'team2' : 'team1'
  return isTeamReadyInScouting(context, opponentTeam)
}

export function buildPickerTeamTendencies(
  context: SeriesScoutingContext,
  team: Team,
  filter: ScoutingFilterState,
  roleScope: PickerRoleScope,
  cellRole: Role,
  championsById: ReadonlyMap<string, Champion>,
): TeamTendenciesResult | null {
  const resolved = context.teams[team]
  if (resolved.status !== 'ready') {
    return null
  }

  const canFilterRoster =
    resolved.startingPlayerIds.length >= MIN_SHARED_STARTING_PLAYERS
  const effectiveWindow = resolveEffectiveScoutingWindow(
    filter.window,
    context.windowMode,
  )

  return aggregateTeamTendencies(
    context.allSeries,
    resolved.teamId,
    context.cutoffMs,
    {
      resolver: context.resolver,
      championsById,
      window: effectiveWindow,
      selectedPatch: context.selectedPatch,
      playerRoles: context.inferredPlayerRoles,
      pickRole: roleScope === 'cell-role' ? cellRole : undefined,
      currentRosterOnly: canFilterRoster && filter.currentRosterOnly,
      startingPlayerIds: resolved.startingPlayerIds,
    },
  )
}

export function sortPickerChampions(
  champions: readonly Champion[],
  tendencies: TeamTendenciesResult,
  sortMode: PickerSortMode,
): PickerChampionEntry[] {
  const statsByChampionId = new Map<string, TeamTendencyRow>()
  for (const row of tendencies.rows) {
    if (row.championId !== null && row.games > 0) {
      statsByChampionId.set(row.championId, row)
    }
  }

  const entries: PickerChampionEntry[] = champions.map((champion) => {
    const stat = statsByChampionId.get(champion.id) ?? null
    const delta =
      stat !== null
        ? getVsTeamDelta(
            stat.games,
            stat.wins,
            tendencies.gameCount,
            tendencies.teamWins,
          )
        : null
    return { champion, stat, delta }
  })

  return entries.sort((left, right) => {
    const leftHasGames = left.stat !== null
    const rightHasGames = right.stat !== null

    // Zero-game champions always stay at the end sorted A-Z
    if (leftHasGames !== rightHasGames) {
      return leftHasGames ? -1 : 1
    }

    if (!leftHasGames || !rightHasGames || sortMode === 'name') {
      return left.champion.name.localeCompare(right.champion.name, 'en')
    }

    const a = left.stat!
    const b = right.stat!

    if (sortMode === 'win-rate') {
      const aQualified = a.games >= MIN_GAMES_FOR_WIN_RATE
      const bQualified = b.games >= MIN_GAMES_FOR_WIN_RATE
      if (aQualified !== bQualified) {
        return aQualified ? -1 : 1
      }
      if (aQualified && bQualified) {
        const rateDiff = b.wins * a.games - a.wins * b.games
        if (rateDiff !== 0) {
          return rateDiff
        }
      }
      if (b.games !== a.games) {
        return b.games - a.games
      }
      return left.champion.name.localeCompare(right.champion.name, 'en')
    }

    // Most played (default): games desc, wins desc, name asc
    if (b.games !== a.games) {
      return b.games - a.games
    }
    if (b.wins !== a.wins) {
      return b.wins - a.wins
    }
    return left.champion.name.localeCompare(right.champion.name, 'en')
  })
}

export function getOpponentGamesByChampionId(
  context: SeriesScoutingContext | null | undefined,
  activeTeam: Team,
  filter: ScoutingFilterState,
  championsById: ReadonlyMap<string, Champion>,
): ReadonlyMap<string, number> {
  if (context === null || context === undefined) {
    return new Map()
  }

  const opponentTeam: Team = activeTeam === 'team1' ? 'team2' : 'team1'
  const resolved = context.teams[opponentTeam]
  if (resolved.status !== 'ready') {
    return new Map()
  }

  const canFilterRoster =
    resolved.startingPlayerIds.length >= MIN_SHARED_STARTING_PLAYERS
  const effectiveWindow = resolveEffectiveScoutingWindow(
    filter.window,
    context.windowMode,
  )

  const tendencies = aggregateTeamTendencies(
    context.allSeries,
    resolved.teamId,
    context.cutoffMs,
    {
      resolver: context.resolver,
      championsById,
      window: effectiveWindow,
      selectedPatch: context.selectedPatch,
      playerRoles: context.inferredPlayerRoles,
      currentRosterOnly: canFilterRoster && filter.currentRosterOnly,
      startingPlayerIds: resolved.startingPlayerIds,
    },
  )

  const map = new Map<string, number>()
  for (const row of tendencies.rows) {
    if (row.championId !== null && row.games >= MIN_OPPONENT_TAG_GAMES) {
      map.set(row.championId, row.games)
    }
  }
  return map
}
