import { useId, useMemo, useState } from 'react'
import type { Champion } from '../data/championParser'
import type { ChampionNameResolver } from '../data/championResolver'
import { CHAMPION_ROLES } from '../data/championRoles'
import type { ImportedSeries, ImportedTeam } from '../data/seriesImport'
import {
  aggregateTeamTendencies,
  countAvailableChampionsByRole,
  DEFAULT_TENDENCY_TOP_LIMIT,
  filterTendencyRowsByRole,
  formatAvailableRoleCountsLine,
  formatBanCountLabel,
  formatChampionLockLabel,
  formatPresenceLabel,
  formatRowRolesLabel,
  formatTeamBaseline,
  formatTendencyDate,
  formatTendencyRecord,
  formatTendencySampleLine,
  formatVsTeamDelta,
  getLockInfoByChampionForImportedSeries,
  getSelectedSeriesPatch,
  getSeriesCutoffMs,
  getSharedAvailableTopChampions,
  getStartingPlayerIdsForTeam,
  getTendencyWindowMode,
  hasImportedDraftActions,
  inferPlayerRoles,
  isLowSample,
  MIN_SHARED_STARTING_PLAYERS,
  sortTendencyRows,
  splitTendencyRowsByLock,
  type ChampionLockInfo,
  type RoleSource,
  type TeamBanRow,
  type TeamTendenciesResult,
  type TeamTendencyRow,
  type TendencyRoleFilter,
  type TendencySortMode,
  type TendencyTimeWindow,
  type TendencyWindowMode,
} from '../data/teamTendencies'
import { Button } from './Button'
import { FilterChip } from './FilterChip'
import { Icon } from './Icon'

export const DEFAULT_VISIBLE_TENDENCY_ROWS = DEFAULT_TENDENCY_TOP_LIMIT

const PATCH_WINDOW_OPTIONS: readonly {
  value: TendencyTimeWindow
  label: string
}[] = [
  { value: 'same-patch', label: 'Same patch' },
  { value: 'last-3-patches', label: 'Last 3 patches' },
  { value: 'all', label: 'All' },
]

const DATE_WINDOW_OPTIONS: readonly {
  value: TendencyTimeWindow
  label: string
}[] = [
  { value: 'last-3-months', label: 'Last 3 months' },
  { value: 'last-6-months', label: 'Last 6 months' },
  { value: 'all', label: 'All' },
]

const SORT_OPTIONS: readonly {
  value: TendencySortMode
  label: string
}[] = [
  { value: 'most-played', label: 'Most played' },
  { value: 'win-rate', label: 'Win rate' },
  { value: 'most-recent', label: 'Most recent' },
]

const ROLE_FILTER_OPTIONS: readonly TendencyRoleFilter[] = [
  'All',
  ...CHAMPION_ROLES,
]

export interface TeamTendenciesPanelProps {
  series: ImportedSeries
  allSeries: readonly ImportedSeries[]
  hasDraftActions?: boolean
  championsById: ReadonlyMap<string, Champion>
  resolver: ChampionNameResolver | null
  initialSelectedGame?: number
  initialWindow?: TendencyTimeWindow
  initialSort?: TendencySortMode
  initialRoleByTeamId?: Readonly<Record<string, TendencyRoleFilter>>
  initialCurrentRosterTeamIds?: readonly string[]
  initialExpandedTeamIds?: readonly string[]
  initialExpandedLockedTeamIds?: readonly string[]
  initialExpandedBanSectionKeys?: readonly string[]
}

export interface TeamTendencyCardProps {
  team: ImportedTeam
  accent: 'team1' | 'team2'
  result: TeamTendenciesResult
  hasDraftData: boolean
  canFilterCurrentRoster: boolean
  currentRosterOnly: boolean
  allAvailableRows: readonly TeamTendencyRow[]
  availableRows: readonly TeamTendencyRow[]
  lockedRows: readonly TeamTendencyRow[]
  selectedRole: TendencyRoleFilter
  lockInfoByKey: ReadonlyMap<string, ChampionLockInfo>
  sharedAvailableTopKeys: ReadonlySet<string>
  championsById: ReadonlyMap<string, Champion>
  expanded: boolean
  lockedExpanded: boolean
  theirBansExpanded: boolean
  bannedAgainstExpanded: boolean
  onSelectRole: (role: TendencyRoleFilter) => void
  onToggleCurrentRoster: () => void
  onToggleExpand: () => void
  onToggleLocked: () => void
  onToggleTheirBans: () => void
  onToggleBannedAgainst: () => void
}

function getWindowOptions(
  mode: TendencyWindowMode,
): readonly { value: TendencyTimeWindow; label: string }[] {
  return mode === 'patch' ? PATCH_WINDOW_OPTIONS : DATE_WINDOW_OPTIONS
}

function formatChampionMetaLine(
  row: TeamTendencyRow,
  lastPlayedLabel: string,
): string {
  const rolesLabel = formatRowRolesLabel(row.roles, row.roleSource)
  if (rolesLabel.length === 0) {
    return `Last played ${lastPlayedLabel}`
  }

  return `${rolesLabel} · Last played ${lastPlayedLabel}`
}

function formatDraftFactsLine(row: TeamTendencyRow): string | null {
  const parts: string[] = []
  if (row.presencePct !== null) {
    parts.push(formatPresenceLabel(row.presencePct))
  }
  if (row.pickPhase !== null) {
    parts.push(row.pickPhase)
  }
  return parts.length > 0 ? parts.join(' · ') : null
}

interface TeamBanSectionProps {
  title: string
  teamName: string
  bans: readonly TeamBanRow[]
  draftGameCount: number
  lockInfoByKey: ReadonlyMap<string, ChampionLockInfo>
  championsById: ReadonlyMap<string, Champion>
  expanded: boolean
  onToggle: () => void
}

function TeamBanSection({
  title,
  teamName,
  bans,
  draftGameCount,
  lockInfoByKey,
  championsById,
  expanded,
  onToggle,
}: TeamBanSectionProps) {
  const panelId = useId()
  const [showAll, setShowAll] = useState(false)
  const hasMore = bans.length > DEFAULT_VISIBLE_TENDENCY_ROWS
  const visibleBans = showAll
    ? bans
    : bans.slice(0, DEFAULT_VISIBLE_TENDENCY_ROWS)

  return (
    <div className="min-w-0 border-t border-outline-variant pt-2.5">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => onToggle()}
        className="state-layer focus-ring inline-flex w-full cursor-pointer items-center justify-between gap-2 rounded-small px-2 py-1.5 text-left text-label-large text-on-surface-variant"
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Icon name="block" size={16} className="shrink-0" />
          <span className="truncate">
            {title} ({bans.length})
          </span>
        </span>
        <Icon
          name="expand_more"
          size={18}
          className={expanded ? 'shrink-0 rotate-180' : 'shrink-0'}
        />
      </button>

      {expanded && (
        <div id={panelId} className="mt-2 min-w-0">
          {bans.length === 0 ? (
            <p className="px-2 text-body-small text-on-surface-variant">
              No bans recorded in this window.
            </p>
          ) : (
            <>
              <table
                aria-label={`${teamName} ${title.toLowerCase()}`}
                className="w-full table-auto border-collapse text-left"
              >
                <thead>
                  <tr className="border-b border-outline-variant text-label-small text-on-surface-variant">
                    <th scope="col" className="pb-2 pr-2 font-medium">
                      Champion
                    </th>
                    <th
                      scope="col"
                      className="pb-2 pl-2 text-right font-medium whitespace-nowrap"
                    >
                      Bans
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {visibleBans.map((banRow) => {
                    const champion =
                      banRow.championId !== null
                        ? championsById.get(banRow.championId)
                        : undefined
                    const lockInfo = lockInfoByKey.get(banRow.championKey)
                    const isLocked = lockInfo !== undefined

                    return (
                      <tr
                        key={banRow.championKey}
                        data-ban-row=""
                        data-lock-status={isLocked ? 'Locked' : 'Available'}
                        className={
                          isLocked
                            ? 'text-body-small text-on-surface-variant opacity-65'
                            : 'text-body-small text-on-surface'
                        }
                      >
                        <td className="py-2 pr-2 align-middle">
                          <div className="flex min-w-0 items-start gap-2">
                            {champion !== undefined && (
                              <img
                                src={champion.iconUrl}
                                alt=""
                                aria-hidden="true"
                                loading="lazy"
                                width={24}
                                height={24}
                                className="mt-0.5 h-6 w-6 shrink-0 rounded-extra-small border border-outline-variant bg-surface-container-high object-cover"
                              />
                            )}
                            <div className="min-w-0">
                              <span className="block truncate font-medium">
                                {banRow.championName}
                              </span>
                              {isLocked ? (
                                <span className="mt-0.5 flex items-start gap-1 text-label-small text-on-surface-variant">
                                  <Icon
                                    name="lock"
                                    size={12}
                                    className="mt-0.5 shrink-0"
                                  />
                                  <span className="break-words">
                                    {formatChampionLockLabel(lockInfo)}
                                  </span>
                                </span>
                              ) : (
                                <span className="block text-label-small text-on-surface-variant">
                                  Available
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2 pl-2 text-right align-middle text-label-small tabular-nums whitespace-nowrap text-on-surface-variant">
                          {formatBanCountLabel(banRow.banCount, draftGameCount)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {hasMore && (
                <div className="mt-2 flex justify-start">
                  <Button
                    variant="text"
                    aria-label={
                      showAll
                        ? `Show top ${DEFAULT_VISIBLE_TENDENCY_ROWS} ${title.toLowerCase()} for ${teamName}`
                        : `Show all ${title.toLowerCase()} for ${teamName}`
                    }
                    onClick={() => setShowAll((current) => !current)}
                  >
                    {showAll
                      ? `Show top ${DEFAULT_VISIBLE_TENDENCY_ROWS}`
                      : 'Show all'}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function TeamTendencyCard({
  team,
  accent,
  result,
  hasDraftData,
  canFilterCurrentRoster,
  currentRosterOnly,
  allAvailableRows,
  availableRows,
  lockedRows,
  selectedRole,
  lockInfoByKey,
  sharedAvailableTopKeys,
  championsById,
  expanded,
  lockedExpanded,
  theirBansExpanded,
  bannedAgainstExpanded,
  onSelectRole,
  onToggleCurrentRoster,
  onToggleExpand,
  onToggleLocked,
  onToggleTheirBans,
  onToggleBannedAgainst,
}: TeamTendencyCardProps) {
  const headingId = useId()
  const sampleId = useId()
  const lockedGroupId = useId()

  const dotClasses = accent === 'team1' ? 'bg-team1' : 'bg-team2'
  const teamTextClasses = accent === 'team1' ? 'text-team1' : 'text-team2'
  const sampleLine = formatTendencySampleLine(
    result.gameCount,
    result.dateRange,
  )
  const baselineText = formatTeamBaseline(result.gameCount, result.teamWins)
  const fullSampleText =
    baselineText !== null ? `${sampleLine} · ${baselineText}` : sampleLine
  const showLowSample = isLowSample(result.gameCount)

  const cardRoleSource: RoleSource = result.rows.some(
    (row) => row.roleSource === 'inferred',
  )
    ? 'inferred'
    : 'approx'
  const availableRoleCounts = countAvailableChampionsByRole(allAvailableRows)
  const availableRoleCountsLine = formatAvailableRoleCountsLine(
    availableRoleCounts,
    cardRoleSource,
  )

  const hasMoreAvailable = availableRows.length > DEFAULT_VISIBLE_TENDENCY_ROWS
  const visibleAvailableRows = expanded
    ? availableRows
    : availableRows.slice(0, DEFAULT_VISIBLE_TENDENCY_ROWS)

  return (
    <section
      aria-labelledby={headingId}
      aria-describedby={sampleId}
      className="min-w-0 rounded-medium border border-outline-variant bg-surface-container-low p-3 expanded:bg-surface-container"
    >
      <h4
        id={headingId}
        className={`flex min-w-0 items-center gap-1.5 text-title-small font-semibold ${teamTextClasses}`}
      >
        <span
          aria-hidden="true"
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotClasses}`}
        />
        <span className="min-w-0 truncate">{team.name}</span>
      </h4>

      <p
        id={sampleId}
        className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-body-small text-on-surface-variant"
      >
        <span>{fullSampleText}</span>
        {showLowSample && (
          <span className="inline-flex items-center rounded-small border border-outline-variant bg-surface-container-highest px-1.5 py-0.5 text-label-small text-on-surface-variant">
            Low sample
          </span>
        )}
      </p>

      {canFilterCurrentRoster && (
        <div
          role="group"
          aria-label={`Roster filter for ${team.name}`}
          className="mt-2.5 space-y-1"
        >
          <FilterChip
            selected={currentRosterOnly}
            onClick={() => onToggleCurrentRoster()}
          >
            Current roster only
          </FilterChip>
          <p className="text-label-small text-on-surface-variant">
            Games with at least 3 of this series&apos; starting players
          </p>
        </div>
      )}

      {result.gameCount > 0 && result.rows.length > 0 && (
        <div className="mt-2.5 min-w-0 space-y-3">
          <div className="space-y-1.5">
            <p className="text-label-small text-on-surface-variant">
              {availableRoleCountsLine}
            </p>

            <div
              role="group"
              aria-label={`Filter ${team.name} by ${
                cardRoleSource === 'inferred' ? 'inferred' : 'approximate'
              } role`}
              className="flex flex-wrap items-center gap-1.5"
            >
              {ROLE_FILTER_OPTIONS.map((role) => (
                <FilterChip
                  key={role}
                  selected={selectedRole === role}
                  onClick={() => onSelectRole(role)}
                >
                  {role}
                </FilterChip>
              ))}
            </div>

            <p className="text-label-small text-on-surface-variant">
              {cardRoleSource === 'inferred'
                ? "Roles are inferred from each player's picks (approx. fallback under 5 games or 60%)."
                : 'Roles are approximate (typical champion role).'}
            </p>
          </div>

          {availableRows.length > 0 ? (
            <div className="min-w-0">
              <table
                aria-labelledby={headingId}
                aria-describedby={sampleId}
                className="w-full table-auto border-collapse text-left"
              >
                <thead>
                  <tr className="border-b border-outline-variant text-label-small text-on-surface-variant">
                    <th scope="col" className="pb-2 pr-2 font-medium">
                      Champion
                    </th>
                    <th
                      scope="col"
                      className="px-1.5 pb-2 text-right font-medium whitespace-nowrap"
                    >
                      Games
                    </th>
                    <th
                      scope="col"
                      className="pb-2 pl-1.5 text-right font-medium whitespace-nowrap"
                    >
                      Record
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {visibleAvailableRows.map((row) => {
                    const champion =
                      row.championId !== null
                        ? championsById.get(row.championId)
                        : undefined
                    const lastPlayedLabel = formatTendencyDate(row.lastPlayedMs)
                    const metaLine = formatChampionMetaLine(
                      row,
                      lastPlayedLabel,
                    )
                    const draftFactsLine = formatDraftFactsLine(row)
                    const inBothPools = sharedAvailableTopKeys.has(
                      row.championKey,
                    )
                    const isFlex = row.roles.length > 1
                    const vsTeamDelta = formatVsTeamDelta(
                      row.games,
                      row.wins,
                      result.gameCount,
                      result.teamWins,
                    )

                    return (
                      <tr
                        key={row.championKey}
                        data-tendency-row=""
                        data-lock-status="Available"
                        className="text-body-small text-on-surface"
                      >
                        <td className="py-2 pr-2 align-middle">
                          <div className="flex min-w-0 items-center gap-2">
                            {champion !== undefined && (
                              <img
                                src={champion.iconUrl}
                                alt=""
                                aria-hidden="true"
                                loading="lazy"
                                width={24}
                                height={24}
                                className="h-6 w-6 shrink-0 rounded-extra-small border border-outline-variant bg-surface-container-high object-cover"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                <span className="truncate font-medium">
                                  {row.championName}
                                </span>
                                {isFlex && (
                                  <span className="inline-flex shrink-0 items-center rounded-small border border-outline-variant bg-surface-container-high px-1.5 py-0.5 text-label-small text-on-surface-variant">
                                    Flex
                                  </span>
                                )}
                                {inBothPools && (
                                  <span className="inline-flex shrink-0 items-center rounded-small border border-outline-variant bg-surface-container-high px-1.5 py-0.5 text-label-small text-on-surface-variant">
                                    In both pools
                                  </span>
                                )}
                              </div>
                              <span className="block text-label-small text-on-surface-variant">
                                {metaLine}
                              </span>
                              {draftFactsLine !== null && (
                                <span className="block text-label-small text-on-surface-variant">
                                  {draftFactsLine}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-1.5 py-2 text-right align-middle tabular-nums whitespace-nowrap">
                          {row.games}
                        </td>
                        <td className="py-2 pl-1.5 text-right align-middle tabular-nums whitespace-nowrap">
                          <span className="block">
                            {formatTendencyRecord(row.games, row.wins)}
                          </span>
                          {vsTeamDelta !== null && (
                            <span className="block text-label-small text-on-surface-variant">
                              {vsTeamDelta}
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {hasMoreAvailable && (
                <div className="mt-2 flex justify-start">
                  <Button
                    variant="text"
                    aria-label={
                      expanded
                        ? `Show top ${DEFAULT_VISIBLE_TENDENCY_ROWS} available champions for ${team.name}`
                        : `Show all available champions for ${team.name}`
                    }
                    onClick={() => onToggleExpand()}
                  >
                    {expanded
                      ? `Show top ${DEFAULT_VISIBLE_TENDENCY_ROWS}`
                      : 'Show all'}
                  </Button>
                </div>
              )}
            </div>
          ) : lockedRows.length > 0 ? (
            <p className="text-body-small text-on-surface-variant">
              {selectedRole === 'All'
                ? 'All champions from this window are locked in this series.'
                : 'All champions for this role in this window are locked in this series.'}
            </p>
          ) : (
            <p className="text-body-small text-on-surface-variant">
              No champions match this role in this window.
            </p>
          )}

          {lockedRows.length > 0 && (
            <div className="min-w-0 border-t border-outline-variant pt-2.5">
              <button
                type="button"
                aria-expanded={lockedExpanded}
                aria-controls={lockedGroupId}
                onClick={() => onToggleLocked()}
                className="state-layer focus-ring inline-flex w-full cursor-pointer items-center justify-between gap-2 rounded-small px-2 py-1.5 text-left text-label-large text-on-surface-variant"
              >
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <Icon name="lock" size={16} className="shrink-0" />
                  <span className="truncate">
                    Locked in this series ({lockedRows.length})
                  </span>
                </span>
                <Icon
                  name="expand_more"
                  size={18}
                  className={
                    lockedExpanded ? 'shrink-0 rotate-180' : 'shrink-0'
                  }
                />
              </button>

              {lockedExpanded && (
                <div id={lockedGroupId} className="mt-2 min-w-0">
                  <table
                    aria-label={`${team.name} locked champions`}
                    className="w-full table-auto border-collapse text-left"
                  >
                    <thead>
                      <tr className="border-b border-outline-variant text-label-small text-on-surface-variant">
                        <th scope="col" className="pb-2 pr-2 font-medium">
                          Champion
                        </th>
                        <th
                          scope="col"
                          className="px-1.5 pb-2 text-right font-medium whitespace-nowrap"
                        >
                          Games
                        </th>
                        <th
                          scope="col"
                          className="pb-2 pl-1.5 text-right font-medium whitespace-nowrap"
                        >
                          Record
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {lockedRows.map((row) => {
                        const champion =
                          row.championId !== null
                            ? championsById.get(row.championId)
                            : undefined
                        const lastPlayedLabel = formatTendencyDate(
                          row.lastPlayedMs,
                        )
                        const metaLine = formatChampionMetaLine(
                          row,
                          lastPlayedLabel,
                        )
                        const draftFactsLine = formatDraftFactsLine(row)
                        const isFlex = row.roles.length > 1
                        const lockInfo = lockInfoByKey.get(row.championKey)
                        const vsTeamDelta = formatVsTeamDelta(
                          row.games,
                          row.wins,
                          result.gameCount,
                          result.teamWins,
                        )

                        return (
                          <tr
                            key={row.championKey}
                            data-tendency-row=""
                            data-lock-status="Locked"
                            className="text-body-small text-on-surface-variant opacity-65"
                          >
                            <td className="py-2 pr-2 align-middle">
                              <div className="flex min-w-0 items-start gap-2">
                                {champion !== undefined && (
                                  <img
                                    src={champion.iconUrl}
                                    alt=""
                                    aria-hidden="true"
                                    loading="lazy"
                                    width={24}
                                    height={24}
                                    className="mt-0.5 h-6 w-6 shrink-0 rounded-extra-small border border-outline-variant bg-surface-container-high object-cover"
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                    <span className="truncate font-medium">
                                      {row.championName}
                                    </span>
                                    {isFlex && (
                                      <span className="inline-flex shrink-0 items-center rounded-small border border-outline-variant bg-surface-container-high px-1.5 py-0.5 text-label-small text-on-surface-variant">
                                        Flex
                                      </span>
                                    )}
                                  </div>
                                  {lockInfo !== undefined && (
                                    <span className="mt-0.5 flex items-start gap-1 text-label-small text-on-surface-variant">
                                      <Icon
                                        name="lock"
                                        size={12}
                                        className="mt-0.5 shrink-0"
                                      />
                                      <span className="break-words">
                                        {formatChampionLockLabel(lockInfo)}
                                      </span>
                                    </span>
                                  )}
                                  <span className="block text-label-small text-on-surface-variant">
                                    {metaLine}
                                  </span>
                                  {draftFactsLine !== null && (
                                    <span className="block text-label-small text-on-surface-variant">
                                      {draftFactsLine}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-1.5 py-2 text-right align-middle tabular-nums whitespace-nowrap">
                              {row.games}
                            </td>
                            <td className="py-2 pl-1.5 text-right align-middle tabular-nums whitespace-nowrap">
                              <span className="block">
                                {formatTendencyRecord(row.games, row.wins)}
                              </span>
                              {vsTeamDelta !== null && (
                                <span className="block text-label-small text-on-surface-variant">
                                  {vsTeamDelta}
                                </span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {hasDraftData ? (
            <>
              <TeamBanSection
                title="Their bans"
                teamName={team.name}
                bans={result.theirBans}
                draftGameCount={result.draftGameCount}
                lockInfoByKey={lockInfoByKey}
                championsById={championsById}
                expanded={theirBansExpanded}
                onToggle={onToggleTheirBans}
              />
              <TeamBanSection
                title="Banned against them"
                teamName={team.name}
                bans={result.bannedAgainstThem}
                draftGameCount={result.draftGameCount}
                lockInfoByKey={lockInfoByKey}
                championsById={championsById}
                expanded={bannedAgainstExpanded}
                onToggle={onToggleBannedAgainst}
              />
            </>
          ) : (
            <p className="border-t border-outline-variant pt-2.5 text-label-small text-on-surface-variant">
              Ban data not loaded
            </p>
          )}
        </div>
      )}
    </section>
  )
}

export function TeamTendenciesPanel({
  series,
  allSeries,
  hasDraftActions,
  championsById,
  resolver,
  initialSelectedGame = 1,
  initialWindow = 'all',
  initialSort = 'most-played',
  initialRoleByTeamId = {},
  initialCurrentRosterTeamIds = [],
  initialExpandedTeamIds = [],
  initialExpandedLockedTeamIds = [],
  initialExpandedBanSectionKeys = [],
}: TeamTendenciesPanelProps) {
  const sectionHeadingId = useId()
  const gameNumbers = useMemo(() => {
    const distinct = new Set<number>()
    for (const game of series.games) {
      if (Number.isInteger(game.gameNumber) && game.gameNumber >= 1) {
        distinct.add(game.gameNumber)
      }
    }
    const sorted = [...distinct].sort((left, right) => left - right)
    return sorted.length > 0 ? sorted : [1]
  }, [series.games])

  const selectedSeriesPatch = useMemo(
    () => getSelectedSeriesPatch(series),
    [series],
  )
  const windowMode = useMemo(() => getTendencyWindowMode(series), [series])
  const windowOptions = getWindowOptions(windowMode)

  const [selectedGameNumber, setSelectedGameNumber] = useState<number>(() =>
    gameNumbers.includes(initialSelectedGame)
      ? initialSelectedGame
      : (gameNumbers[0] ?? 1),
  )
  const [selectedWindow, setSelectedWindow] = useState<TendencyTimeWindow>(
    () =>
      windowOptions.some((option) => option.value === initialWindow)
        ? initialWindow
        : 'all',
  )
  const [selectedSort, setSelectedSort] =
    useState<TendencySortMode>(initialSort)
  const [roleByTeamId, setRoleByTeamId] = useState<
    Readonly<Record<string, TendencyRoleFilter>>
  >(() => ({ ...initialRoleByTeamId }))
  const [currentRosterTeamIds, setCurrentRosterTeamIds] = useState<
    ReadonlySet<string>
  >(() => new Set(initialCurrentRosterTeamIds))
  const [expandedTeamIds, setExpandedTeamIds] = useState<ReadonlySet<string>>(
    () => new Set(initialExpandedTeamIds),
  )
  const [expandedLockedTeamIds, setExpandedLockedTeamIds] = useState<
    ReadonlySet<string>
  >(() => new Set(initialExpandedLockedTeamIds))
  const [expandedBanSections, setExpandedBanSections] = useState<
    ReadonlySet<string>
  >(() => new Set(initialExpandedBanSectionKeys))

  const effectiveHasDraftActions =
    hasDraftActions ?? hasImportedDraftActions(allSeries)

  const effectiveGameNumber = gameNumbers.includes(selectedGameNumber)
    ? selectedGameNumber
    : (gameNumbers[0] ?? 1)
  const effectiveWindow = windowOptions.some(
    (option) => option.value === selectedWindow,
  )
    ? selectedWindow
    : 'all'

  const cutoffMs = getSeriesCutoffMs(series)
  const team1 = series.teams?.[0] ?? null
  const team2 = series.teams?.[1] ?? null

  const inferredPlayerRoles = useMemo(
    () => inferPlayerRoles(allSeries, { resolver, championsById }),
    [allSeries, resolver, championsById],
  )

  const team1StartingPlayerIds = useMemo(
    () => (team1 !== null ? getStartingPlayerIdsForTeam(series, team1.id) : []),
    [series, team1],
  )
  const team2StartingPlayerIds = useMemo(
    () => (team2 !== null ? getStartingPlayerIdsForTeam(series, team2.id) : []),
    [series, team2],
  )
  const team1CanFilterCurrentRoster =
    team1StartingPlayerIds.length >= MIN_SHARED_STARTING_PLAYERS
  const team2CanFilterCurrentRoster =
    team2StartingPlayerIds.length >= MIN_SHARED_STARTING_PLAYERS
  const team1CurrentRosterOnly =
    team1 !== null &&
    team1CanFilterCurrentRoster &&
    currentRosterTeamIds.has(team1.id)
  const team2CurrentRosterOnly =
    team2 !== null &&
    team2CanFilterCurrentRoster &&
    currentRosterTeamIds.has(team2.id)

  const team1Tendencies = useMemo(
    () =>
      team1 !== null && cutoffMs !== null
        ? aggregateTeamTendencies(allSeries, team1.id, cutoffMs, {
            resolver,
            championsById,
            window: effectiveWindow,
            selectedPatch: selectedSeriesPatch,
            playerRoles: inferredPlayerRoles,
            currentRosterOnly: team1CurrentRosterOnly,
            startingPlayerIds: team1StartingPlayerIds,
          })
        : {
            teamId: team1?.id ?? '',
            rows: [],
            gameCount: 0,
            teamWins: 0,
            dateRange: null,
            draftGameCount: 0,
            theirBans: [],
            bannedAgainstThem: [],
          },
    [
      allSeries,
      team1,
      cutoffMs,
      resolver,
      championsById,
      effectiveWindow,
      selectedSeriesPatch,
      inferredPlayerRoles,
      team1CurrentRosterOnly,
      team1StartingPlayerIds,
    ],
  )

  const team2Tendencies = useMemo(
    () =>
      team2 !== null && cutoffMs !== null
        ? aggregateTeamTendencies(allSeries, team2.id, cutoffMs, {
            resolver,
            championsById,
            window: effectiveWindow,
            selectedPatch: selectedSeriesPatch,
            playerRoles: inferredPlayerRoles,
            currentRosterOnly: team2CurrentRosterOnly,
            startingPlayerIds: team2StartingPlayerIds,
          })
        : {
            teamId: team2?.id ?? '',
            rows: [],
            gameCount: 0,
            teamWins: 0,
            dateRange: null,
            draftGameCount: 0,
            theirBans: [],
            bannedAgainstThem: [],
          },
    [
      allSeries,
      team2,
      cutoffMs,
      resolver,
      championsById,
      effectiveWindow,
      selectedSeriesPatch,
      inferredPlayerRoles,
      team2CurrentRosterOnly,
      team2StartingPlayerIds,
    ],
  )

  const lockInfoByKey = useMemo(
    () =>
      getLockInfoByChampionForImportedSeries(
        series,
        effectiveGameNumber,
        resolver,
      ),
    [series, effectiveGameNumber, resolver],
  )

  const team1Split = useMemo(
    () => splitTendencyRowsByLock(team1Tendencies.rows, lockInfoByKey),
    [team1Tendencies.rows, lockInfoByKey],
  )
  const team2Split = useMemo(
    () => splitTendencyRowsByLock(team2Tendencies.rows, lockInfoByKey),
    [team2Tendencies.rows, lockInfoByKey],
  )

  const sharedAvailableTopKeys = useMemo(
    () =>
      getSharedAvailableTopChampions(
        team1Split.available,
        team2Split.available,
        DEFAULT_VISIBLE_TENDENCY_ROWS,
      ),
    [team1Split.available, team2Split.available],
  )

  const team1Role: TendencyRoleFilter =
    team1 !== null ? (roleByTeamId[team1.id] ?? 'All') : 'All'
  const team2Role: TendencyRoleFilter =
    team2 !== null ? (roleByTeamId[team2.id] ?? 'All') : 'All'

  const team1AvailableSorted = useMemo(
    () =>
      sortTendencyRows(
        filterTendencyRowsByRole(team1Split.available, team1Role),
        selectedSort,
      ),
    [team1Split.available, team1Role, selectedSort],
  )
  const team1LockedSorted = useMemo(
    () =>
      sortTendencyRows(
        filterTendencyRowsByRole(team1Split.locked, team1Role),
        selectedSort,
      ),
    [team1Split.locked, team1Role, selectedSort],
  )
  const team2AvailableSorted = useMemo(
    () =>
      sortTendencyRows(
        filterTendencyRowsByRole(team2Split.available, team2Role),
        selectedSort,
      ),
    [team2Split.available, team2Role, selectedSort],
  )
  const team2LockedSorted = useMemo(
    () =>
      sortTendencyRows(
        filterTendencyRowsByRole(team2Split.locked, team2Role),
        selectedSort,
      ),
    [team2Split.locked, team2Role, selectedSort],
  )

  if (team1 === null || team2 === null) {
    return null
  }

  function handleSelectRole(teamId: string, role: TendencyRoleFilter) {
    setRoleByTeamId((current) => ({ ...current, [teamId]: role }))
  }

  function handleToggleCurrentRoster(teamId: string) {
    setCurrentRosterTeamIds((current) => {
      const next = new Set(current)
      if (next.has(teamId)) {
        next.delete(teamId)
      } else {
        next.add(teamId)
      }
      return next
    })
  }

  function handleToggleExpand(teamId: string) {
    setExpandedTeamIds((current) => {
      const next = new Set(current)
      if (next.has(teamId)) {
        next.delete(teamId)
      } else {
        next.add(teamId)
      }
      return next
    })
  }

  function handleToggleLocked(teamId: string) {
    setExpandedLockedTeamIds((current) => {
      const next = new Set(current)
      if (next.has(teamId)) {
        next.delete(teamId)
      } else {
        next.add(teamId)
      }
      return next
    })
  }

  function handleToggleBanSection(key: string) {
    setExpandedBanSections((current) => {
      const next = new Set(current)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }

  return (
    <section
      aria-labelledby={sectionHeadingId}
      className="@container min-w-0 space-y-3"
    >
      <div className="flex flex-col gap-2">
        <h3
          id={sectionHeadingId}
          className="text-label-small font-semibold tracking-wider text-on-surface-variant uppercase"
        >
          Team tendencies
        </h3>

        <p className="text-body-small text-on-surface-variant">
          Availability for Game {effectiveGameNumber} of this series
        </p>

        {gameNumbers.length > 1 && (
          <div
            role="group"
            aria-label="Game for Fearless lock status"
            className="flex flex-wrap items-center gap-2"
          >
            {gameNumbers.map((gameNumber) => (
              <FilterChip
                key={gameNumber}
                selected={effectiveGameNumber === gameNumber}
                onClick={() => setSelectedGameNumber(gameNumber)}
              >
                Game {gameNumber}
              </FilterChip>
            ))}
          </div>
        )}

        <div
          role="group"
          aria-label="Time window"
          className="flex flex-wrap items-center gap-2"
        >
          {windowOptions.map((option) => (
            <FilterChip
              key={option.value}
              selected={effectiveWindow === option.value}
              onClick={() => setSelectedWindow(option.value)}
            >
              {option.label}
            </FilterChip>
          ))}
        </div>

        <div
          role="group"
          aria-label="Sort champions"
          className="flex flex-wrap items-center gap-2"
        >
          {SORT_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              selected={selectedSort === option.value}
              onClick={() => setSelectedSort(option.value)}
            >
              {option.label}
            </FilterChip>
          ))}
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 @[42rem]:grid-cols-2">
        <TeamTendencyCard
          team={team1}
          accent="team1"
          result={team1Tendencies}
          hasDraftData={effectiveHasDraftActions}
          canFilterCurrentRoster={team1CanFilterCurrentRoster}
          currentRosterOnly={team1CurrentRosterOnly}
          allAvailableRows={team1Split.available}
          availableRows={team1AvailableSorted}
          lockedRows={team1LockedSorted}
          selectedRole={team1Role}
          lockInfoByKey={lockInfoByKey}
          sharedAvailableTopKeys={sharedAvailableTopKeys}
          championsById={championsById}
          expanded={expandedTeamIds.has(team1.id)}
          lockedExpanded={expandedLockedTeamIds.has(team1.id)}
          theirBansExpanded={expandedBanSections.has(`${team1.id}:their`)}
          bannedAgainstExpanded={expandedBanSections.has(`${team1.id}:against`)}
          onSelectRole={(role) => handleSelectRole(team1.id, role)}
          onToggleCurrentRoster={() => handleToggleCurrentRoster(team1.id)}
          onToggleExpand={() => handleToggleExpand(team1.id)}
          onToggleLocked={() => handleToggleLocked(team1.id)}
          onToggleTheirBans={() => handleToggleBanSection(`${team1.id}:their`)}
          onToggleBannedAgainst={() =>
            handleToggleBanSection(`${team1.id}:against`)
          }
        />
        <TeamTendencyCard
          team={team2}
          accent="team2"
          result={team2Tendencies}
          hasDraftData={effectiveHasDraftActions}
          canFilterCurrentRoster={team2CanFilterCurrentRoster}
          currentRosterOnly={team2CurrentRosterOnly}
          allAvailableRows={team2Split.available}
          availableRows={team2AvailableSorted}
          lockedRows={team2LockedSorted}
          selectedRole={team2Role}
          lockInfoByKey={lockInfoByKey}
          sharedAvailableTopKeys={sharedAvailableTopKeys}
          championsById={championsById}
          expanded={expandedTeamIds.has(team2.id)}
          lockedExpanded={expandedLockedTeamIds.has(team2.id)}
          theirBansExpanded={expandedBanSections.has(`${team2.id}:their`)}
          bannedAgainstExpanded={expandedBanSections.has(`${team2.id}:against`)}
          onSelectRole={(role) => handleSelectRole(team2.id, role)}
          onToggleCurrentRoster={() => handleToggleCurrentRoster(team2.id)}
          onToggleExpand={() => handleToggleExpand(team2.id)}
          onToggleLocked={() => handleToggleLocked(team2.id)}
          onToggleTheirBans={() => handleToggleBanSection(`${team2.id}:their`)}
          onToggleBannedAgainst={() =>
            handleToggleBanSection(`${team2.id}:against`)
          }
        />
      </div>
    </section>
  )
}
