import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Champion } from '../data/championParser'
import type { ChampionNameResolver } from '../data/championResolver'
import { CHAMPION_ROLES } from '../data/championRoles'
import type { ImportedSeries, ImportedTeam } from '../data/seriesImport'
import {
  aggregateTeamTendencies,
  countAvailableChampionsByRole,
  filterTendencyRowsByRole,
  formatBanCountLabel,
  formatBanLockTag,
  formatChampionLockLabel,
  formatPresenceLabel,
  formatRowRolesLabel,
  formatTeamBaseline,
  formatTendencyDate,
  formatTendencyRecord,
  formatTendencySampleLine,
  getLockInfoByChampionForImportedSeries,
  getSelectedSeriesPatch,
  getSeriesCutoffMs,
  getSharedAvailableTopChampions,
  getStartingPlayerIdsForTeam,
  getTendencyWindowMode,
  getVsTeamDelta,
  hasAnyVsTeamDelta,
  hasImportedDraftActions,
  inferPlayerRoles,
  isLowSample,
  MIN_SHARED_STARTING_PLAYERS,
  sortTendencyRows,
  splitTendencyRowsByLock,
  type ChampionLockInfo,
  type TeamBanRow,
  type TeamTendenciesResult,
  type TeamTendencyRow,
  type TendencyRoleFilter,
  type TendencySortMode,
  type TendencyTimeWindow,
  type TendencyWindowMode,
  type VsTeamDelta,
} from '../data/teamTendencies'
import type { Team } from '../engine/types'
import { Button } from './Button'
import { ConnectedButtonGroup } from './ConnectedButtonGroup'
import { FilterChip } from './FilterChip'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import {
  collapseTendencyRows,
  DEFAULT_VISIBLE_TENDENCY_ROWS,
  formatRoleChipAriaLabel,
  formatRoleChipLabel,
  formatShowMoreLabel,
  getTendencyListSlice,
  reduceInfoToggletip,
  shouldShowHorizontalFade,
  showMoreTendencyRows,
} from './teamTendenciesUi'

export { DEFAULT_VISIBLE_TENDENCY_ROWS }

interface WindowChipOption {
  value: TendencyTimeWindow
  label: string
  ariaLabel?: string
}

const PATCH_WINDOW_OPTIONS: readonly WindowChipOption[] = [
  { value: 'same-patch', label: 'Same patch' },
  { value: 'last-3-patches', label: 'Last 3', ariaLabel: 'Last 3 patches' },
  { value: 'all', label: 'All patches' },
]

const DATE_WINDOW_OPTIONS: readonly WindowChipOption[] = [
  { value: 'last-3-months', label: 'Last 3 months' },
  { value: 'last-6-months', label: 'Last 6 months' },
  { value: 'all', label: 'All dates' },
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
  selectedWindow?: TendencyTimeWindow
  onWindowChange?: (window: TendencyTimeWindow) => void
  currentRosterOnly?: boolean
  onCurrentRosterOnlyChange?: (currentRosterOnly: boolean) => void
  initialActiveTeam?: Team
  initialSelectedGame?: number
  initialWindow?: TendencyTimeWindow
  initialSort?: TendencySortMode
  initialRole?: TendencyRoleFilter
  initialCurrentRosterOnly?: boolean
  initialInfoOpen?: boolean
  initialVisiblePickCount?: number
  initialVisibleBanCountBySectionKey?: Readonly<Record<string, number>>
  initialExpandedLockedTeamIds?: readonly string[]
  initialExpandedBanSectionKeys?: readonly string[]
}

export interface TeamTendencyCardProps {
  team: ImportedTeam
  accent: Team
  result: TeamTendenciesResult
  hasDraftData: boolean
  availableRows: readonly TeamTendencyRow[]
  lockedRows: readonly TeamTendencyRow[]
  selectedRole: TendencyRoleFilter
  lockInfoByKey: ReadonlyMap<string, ChampionLockInfo>
  sharedAvailableTopKeys: ReadonlySet<string>
  championsById: ReadonlyMap<string, Champion>
  visiblePickLimit: number
  theirBansVisibleLimit: number
  bannedAgainstVisibleLimit: number
  lockedExpanded: boolean
  theirBansExpanded: boolean
  bannedAgainstExpanded: boolean
  onShowMorePicks: () => void
  onCollapsePicks: () => void
  onToggleLocked: () => void
  onToggleTheirBans: () => void
  onShowMoreTheirBans: () => void
  onCollapseTheirBans: () => void
  onToggleBannedAgainst: () => void
  onShowMoreBannedAgainst: () => void
  onCollapseBannedAgainst: () => void
}

function getWindowOptions(
  mode: TendencyWindowMode,
): readonly WindowChipOption[] {
  return mode === 'patch' ? PATCH_WINDOW_OPTIONS : DATE_WINDOW_OPTIONS
}

function renderRowDetails(
  row: TeamTendencyRow,
  lastPlayedLabel: string,
  inBothPools: boolean,
): ReactNode {
  const items: { key: string; node: ReactNode }[] = []

  const rolesLabel = formatRowRolesLabel(row.roles, row.roleSource)
  if (rolesLabel.length > 0) {
    items.push({ key: 'roles', node: rolesLabel })
  }
  if (row.roles.length > 1) {
    items.push({ key: 'flex', node: 'Flex' })
  }
  items.push({
    key: 'last',
    node: (
      <>
        <span aria-hidden="true">Last: {lastPlayedLabel}</span>
        <span className="sr-only">Last played {lastPlayedLabel}</span>
      </>
    ),
  })
  if (inBothPools) {
    items.push({ key: 'shared', node: 'In both pools' })
  }
  if (row.presencePct !== null) {
    items.push({
      key: 'presence',
      node: formatPresenceLabel(row.presencePct),
    })
  }
  if (row.pickPhase !== null) {
    items.push({ key: 'phase', node: row.pickPhase })
  }

  return items.map((item, index) => (
    <Fragment key={item.key}>
      {index > 0 && ' · '}
      {item.node}
    </Fragment>
  ))
}

function getVsTeamDeltaColorClass(delta: VsTeamDelta): string {
  if (delta.kind === 'positive') {
    return 'text-semi-prio'
  }
  if (delta.kind === 'negative') {
    return 'text-error'
  }
  return 'text-on-surface-variant'
}

function scrollHeadingIntoView(element: HTMLElement | null): void {
  if (element === null || typeof element.scrollIntoView !== 'function') {
    return
  }
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  element.scrollIntoView({
    behavior: prefersReducedMotion ? 'auto' : 'smooth',
    block: 'nearest',
  })
}

interface TeamBanSectionProps {
  title: string
  teamName: string
  bans: readonly TeamBanRow[]
  draftGameCount: number
  lockInfoByKey: ReadonlyMap<string, ChampionLockInfo>
  championsById: ReadonlyMap<string, Champion>
  expanded: boolean
  visibleLimit: number
  onToggle: () => void
  onShowMore: () => void
  onCollapse: () => void
}

function TeamBanSection({
  title,
  teamName,
  bans,
  draftGameCount,
  lockInfoByKey,
  championsById,
  expanded,
  visibleLimit,
  onToggle,
  onShowMore,
  onCollapse,
}: TeamBanSectionProps) {
  const panelId = useId()
  const headingRef = useRef<HTMLButtonElement | null>(null)
  const slice = getTendencyListSlice(bans.length, visibleLimit)
  const visibleBans = bans.slice(0, slice.visibleCount)
  const showMoreLabel = formatShowMoreLabel(slice.remainingCount)

  function handleCollapse() {
    onCollapse()
    scrollHeadingIntoView(headingRef.current)
  }

  return (
    <div className="min-w-0 border-t border-outline-variant pt-2.5">
      <button
        ref={headingRef}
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
                    <th scope="col" className="pb-2 pr-1.5 font-medium">
                      Champion
                    </th>
                    <th
                      scope="col"
                      className="pb-2 pl-1.5 text-right font-medium whitespace-nowrap"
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
                        <td className="py-2 pr-1.5 align-middle">
                          <div className="flex min-w-0 items-center gap-1.5">
                            {champion !== undefined && (
                              <img
                                src={champion.iconUrl}
                                alt=""
                                aria-hidden="true"
                                loading="lazy"
                                width={20}
                                height={20}
                                className="h-5 w-5 shrink-0 rounded-extra-small border border-outline-variant bg-surface-container-high object-cover"
                              />
                            )}
                            <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                              <span className="truncate font-medium">
                                {banRow.championName}
                              </span>
                              {isLocked && (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-small border border-outline-variant bg-surface-container-high px-1.5 py-0.5 text-label-small text-on-surface-variant">
                                  <Icon
                                    name="lock"
                                    size={12}
                                    className="shrink-0"
                                  />
                                  <span>{formatBanLockTag(lockInfo)}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2 pl-1.5 text-right align-middle text-label-small tabular-nums whitespace-nowrap text-on-surface-variant">
                          {formatBanCountLabel(banRow.banCount, draftGameCount)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {(slice.canShowMore || slice.canCollapse) && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {slice.canShowMore && (
                    <Button
                      variant="text"
                      aria-label={`${showMoreLabel} ${title.toLowerCase()} for ${teamName}`}
                      onClick={() => onShowMore()}
                    >
                      {showMoreLabel}
                    </Button>
                  )}
                  {slice.canCollapse && (
                    <Button
                      variant="text"
                      aria-label={`Show top ${DEFAULT_VISIBLE_TENDENCY_ROWS} ${title.toLowerCase()} for ${teamName}`}
                      onClick={() => handleCollapse()}
                    >
                      Show top {DEFAULT_VISIBLE_TENDENCY_ROWS}
                    </Button>
                  )}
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
  availableRows,
  lockedRows,
  selectedRole,
  lockInfoByKey,
  sharedAvailableTopKeys,
  championsById,
  visiblePickLimit,
  theirBansVisibleLimit,
  bannedAgainstVisibleLimit,
  lockedExpanded,
  theirBansExpanded,
  bannedAgainstExpanded,
  onShowMorePicks,
  onCollapsePicks,
  onToggleLocked,
  onToggleTheirBans,
  onShowMoreTheirBans,
  onCollapseTheirBans,
  onToggleBannedAgainst,
  onShowMoreBannedAgainst,
  onCollapseBannedAgainst,
}: TeamTendencyCardProps) {
  const headingId = useId()
  const sampleId = useId()
  const lockedGroupId = useId()
  const headingRef = useRef<HTMLHeadingElement | null>(null)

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

  const pickSlice = getTendencyListSlice(availableRows.length, visiblePickLimit)
  const visibleAvailableRows = availableRows.slice(0, pickSlice.visibleCount)
  const showMorePicksLabel = formatShowMoreLabel(pickSlice.remainingCount)
  const showAvailableVsTeam = hasAnyVsTeamDelta(
    availableRows,
    result.gameCount,
    result.teamWins,
  )
  const showLockedVsTeam = hasAnyVsTeamDelta(
    lockedRows,
    result.gameCount,
    result.teamWins,
  )

  function handleCollapsePicks() {
    onCollapsePicks()
    scrollHeadingIntoView(headingRef.current)
  }

  return (
    <section
      aria-labelledby={headingId}
      aria-describedby={sampleId}
      className="min-w-0 rounded-medium border border-outline-variant bg-surface-container-low px-2.5 py-3 medium:p-3 expanded:bg-surface-container"
    >
      <h4
        ref={headingRef}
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

      {result.gameCount > 0 && result.rows.length > 0 && (
        <div className="mt-2.5 min-w-0 space-y-3">
          {availableRows.length > 0 ? (
            <div className="min-w-0">
              <table
                aria-labelledby={headingId}
                aria-describedby={sampleId}
                className="w-full table-auto border-collapse text-left"
              >
                <thead>
                  <tr className="border-b border-outline-variant text-label-small text-on-surface-variant">
                    <th scope="col" className="pb-2 pr-1 font-medium">
                      Champion
                    </th>
                    <th
                      scope="col"
                      className="px-1 pb-2 text-right font-medium whitespace-nowrap"
                    >
                      Games
                    </th>
                    <th
                      scope="col"
                      className="px-1 pb-2 text-right font-medium whitespace-nowrap"
                    >
                      Record
                    </th>
                    {showAvailableVsTeam && (
                      <th
                        scope="col"
                        className="pb-2 pl-1 text-right font-medium"
                      >
                        vs team (pts)
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {visibleAvailableRows.map((row) => {
                    const champion =
                      row.championId !== null
                        ? championsById.get(row.championId)
                        : undefined
                    const lastPlayedLabel = formatTendencyDate(row.lastPlayedMs)
                    const inBothPools = sharedAvailableTopKeys.has(
                      row.championKey,
                    )
                    const delta = getVsTeamDelta(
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
                        <td className="py-2 pr-1 align-middle">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex min-w-0 items-center gap-1.5">
                              {champion !== undefined && (
                                <img
                                  src={champion.iconUrl}
                                  alt=""
                                  aria-hidden="true"
                                  loading="lazy"
                                  width={20}
                                  height={20}
                                  className="h-5 w-5 shrink-0 rounded-extra-small border border-outline-variant bg-surface-container-high object-cover"
                                />
                              )}
                              <span className="min-w-0 truncate font-medium">
                                {row.championName}
                              </span>
                            </div>
                            <div
                              data-tendency-details=""
                              className="text-label-small text-on-surface-variant"
                            >
                              {renderRowDetails(
                                row,
                                lastPlayedLabel,
                                inBothPools,
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-1 py-2 text-right align-middle tabular-nums whitespace-nowrap">
                          {row.games}
                        </td>
                        <td className="px-1 py-2 text-right align-middle tabular-nums whitespace-nowrap">
                          {formatTendencyRecord(row.games, row.wins)}
                        </td>
                        {showAvailableVsTeam && (
                          <td className="py-2 pl-1 text-right align-middle tabular-nums whitespace-nowrap">
                            {delta !== null ? (
                              <span className={getVsTeamDeltaColorClass(delta)}>
                                <span aria-hidden="true">{delta.display}</span>
                                <span className="sr-only">{delta.srText}</span>
                              </span>
                            ) : (
                              <span className="text-on-surface-variant">
                                <span aria-hidden="true">—</span>
                                <span className="sr-only">
                                  fewer than 5 games
                                </span>
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {(pickSlice.canShowMore || pickSlice.canCollapse) && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {pickSlice.canShowMore && (
                    <Button
                      variant="text"
                      aria-label={`${showMorePicksLabel} available champions for ${team.name}`}
                      onClick={() => onShowMorePicks()}
                    >
                      {showMorePicksLabel}
                    </Button>
                  )}
                  {pickSlice.canCollapse && (
                    <Button
                      variant="text"
                      aria-label={`Show top ${DEFAULT_VISIBLE_TENDENCY_ROWS} available champions for ${team.name}`}
                      onClick={() => handleCollapsePicks()}
                    >
                      Show top {DEFAULT_VISIBLE_TENDENCY_ROWS}
                    </Button>
                  )}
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
                        <th scope="col" className="pb-2 pr-1 font-medium">
                          Champion
                        </th>
                        <th
                          scope="col"
                          className="px-1 pb-2 text-right font-medium whitespace-nowrap"
                        >
                          Games
                        </th>
                        <th
                          scope="col"
                          className="px-1 pb-2 text-right font-medium whitespace-nowrap"
                        >
                          Record
                        </th>
                        {showLockedVsTeam && (
                          <th
                            scope="col"
                            className="pb-2 pl-1 text-right font-medium"
                          >
                            vs team (pts)
                          </th>
                        )}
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
                        const lockInfo = lockInfoByKey.get(row.championKey)
                        const delta = getVsTeamDelta(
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
                            <td className="py-2 pr-1 align-middle">
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  {champion !== undefined && (
                                    <img
                                      src={champion.iconUrl}
                                      alt=""
                                      aria-hidden="true"
                                      loading="lazy"
                                      width={20}
                                      height={20}
                                      className="h-5 w-5 shrink-0 rounded-extra-small border border-outline-variant bg-surface-container-high object-cover"
                                    />
                                  )}
                                  <span className="min-w-0 truncate font-medium">
                                    {row.championName}
                                  </span>
                                </div>
                                {lockInfo !== undefined && (
                                  <span className="flex items-start gap-1 text-label-small text-on-surface-variant">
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
                                <div
                                  data-tendency-details=""
                                  className="text-label-small text-on-surface-variant"
                                >
                                  {renderRowDetails(
                                    row,
                                    lastPlayedLabel,
                                    false,
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-1 py-2 text-right align-middle tabular-nums whitespace-nowrap">
                              {row.games}
                            </td>
                            <td className="px-1 py-2 text-right align-middle tabular-nums whitespace-nowrap">
                              {formatTendencyRecord(row.games, row.wins)}
                            </td>
                            {showLockedVsTeam && (
                              <td className="py-2 pl-1 text-right align-middle tabular-nums whitespace-nowrap">
                                {delta !== null ? (
                                  <span
                                    className={getVsTeamDeltaColorClass(delta)}
                                  >
                                    <span aria-hidden="true">
                                      {delta.display}
                                    </span>
                                    <span className="sr-only">
                                      {delta.srText}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-on-surface-variant">
                                    <span aria-hidden="true">—</span>
                                    <span className="sr-only">
                                      fewer than 5 games
                                    </span>
                                  </span>
                                )}
                              </td>
                            )}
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
                visibleLimit={theirBansVisibleLimit}
                onToggle={onToggleTheirBans}
                onShowMore={onShowMoreTheirBans}
                onCollapse={onCollapseTheirBans}
              />
              <TeamBanSection
                title="Banned against them"
                teamName={team.name}
                bans={result.bannedAgainstThem}
                draftGameCount={result.draftGameCount}
                lockInfoByKey={lockInfoByKey}
                championsById={championsById}
                expanded={bannedAgainstExpanded}
                visibleLimit={bannedAgainstVisibleLimit}
                onToggle={onToggleBannedAgainst}
                onShowMore={onShowMoreBannedAgainst}
                onCollapse={onCollapseBannedAgainst}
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
  selectedWindow: controlledWindow,
  onWindowChange,
  currentRosterOnly: controlledCurrentRosterOnly,
  onCurrentRosterOnlyChange,
  initialActiveTeam = 'team1',
  initialSelectedGame = 1,
  initialWindow = 'all',
  initialSort = 'most-played',
  initialRole = 'All',
  initialCurrentRosterOnly = false,
  initialInfoOpen = false,
  initialVisiblePickCount = DEFAULT_VISIBLE_TENDENCY_ROWS,
  initialVisibleBanCountBySectionKey = {},
  initialExpandedLockedTeamIds = [],
  initialExpandedBanSectionKeys = [],
}: TeamTendenciesPanelProps) {
  const sectionHeadingId = useId()
  const teamTabsBaseId = useId()
  const infoPopoverId = useId()
  const gameLabelId = useId()
  const windowLabelId = useId()
  const rosterLabelId = useId()
  const sortLabelId = useId()
  const roleLabelId = useId()
  const infoContainerRef = useRef<HTMLDivElement | null>(null)
  const roleScrollerRef = useRef<HTMLDivElement | null>(null)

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

  const [activeTeam, setActiveTeam] = useState<Team>(initialActiveTeam)
  const [selectedGameNumber, setSelectedGameNumber] = useState<number>(() =>
    gameNumbers.includes(initialSelectedGame)
      ? initialSelectedGame
      : (gameNumbers[0] ?? 1),
  )
  const [uncontrolledWindow, setUncontrolledWindow] =
    useState<TendencyTimeWindow>(() =>
      windowOptions.some((option) => option.value === initialWindow)
        ? initialWindow
        : 'all',
    )
  const [selectedSort, setSelectedSort] =
    useState<TendencySortMode>(initialSort)
  const [selectedRole, setSelectedRole] =
    useState<TendencyRoleFilter>(initialRole)
  const [uncontrolledCurrentRosterOnly, setUncontrolledCurrentRosterOnly] =
    useState<boolean>(initialCurrentRosterOnly)

  const selectedWindow = controlledWindow ?? uncontrolledWindow
  const currentRosterOnly =
    controlledCurrentRosterOnly ?? uncontrolledCurrentRosterOnly

  function handleWindowChange(nextWindow: TendencyTimeWindow) {
    if (onWindowChange !== undefined) {
      onWindowChange(nextWindow)
    } else {
      setUncontrolledWindow(nextWindow)
    }
  }

  function handleToggleCurrentRoster() {
    const nextValue = !currentRosterOnly
    if (onCurrentRosterOnlyChange !== undefined) {
      onCurrentRosterOnlyChange(nextValue)
    } else {
      setUncontrolledCurrentRosterOnly(nextValue)
    }
  }
  const [infoOpen, setInfoOpen] = useState<boolean>(initialInfoOpen)
  const [showRoleFade, setShowRoleFade] = useState<boolean>(false)
  const [visiblePickCountByTeamId, setVisiblePickCountByTeamId] = useState<
    Readonly<Record<string, number>>
  >({})
  const [visibleBanCountBySectionKey, setVisibleBanCountBySectionKey] =
    useState<Readonly<Record<string, number>>>(() => ({
      ...initialVisibleBanCountBySectionKey,
    }))
  const [expandedLockedTeamIds, setExpandedLockedTeamIds] = useState<
    ReadonlySet<string>
  >(() => new Set(initialExpandedLockedTeamIds))
  const [expandedBanSections, setExpandedBanSections] = useState<
    ReadonlySet<string>
  >(() => new Set(initialExpandedBanSectionKeys))

  useEffect(() => {
    if (!infoOpen) {
      return
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') {
        return
      }
      const next = reduceInfoToggletip(true, {
        type: 'keyDown',
        key: event.key,
      })
      if (!next.open) {
        event.preventDefault()
        setInfoOpen(false)
        if (next.shouldRestoreFocus) {
          infoContainerRef.current
            ?.querySelector<HTMLButtonElement>('button[aria-expanded]')
            ?.focus()
        }
      }
    }

    function handlePointerDown(event: PointerEvent) {
      const container = infoContainerRef.current
      if (
        container !== null &&
        event.target instanceof Node &&
        !container.contains(event.target)
      ) {
        const next = reduceInfoToggletip(true, { type: 'outsidePointer' })
        setInfoOpen(next.open)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [infoOpen])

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
  const canFilterAnyCurrentRoster =
    team1CanFilterCurrentRoster || team2CanFilterCurrentRoster
  const team1CurrentRosterOnly =
    currentRosterOnly && team1CanFilterCurrentRoster
  const team2CurrentRosterOnly =
    currentRosterOnly && team2CanFilterCurrentRoster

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

  const activeTeamData =
    activeTeam === 'team1'
      ? {
          team: team1,
          accent: 'team1' as const,
          result: team1Tendencies,
          split: team1Split,
        }
      : {
          team: team2,
          accent: 'team2' as const,
          result: team2Tendencies,
          split: team2Split,
        }

  const activeAvailableRoleCounts = useMemo(
    () => countAvailableChampionsByRole(activeTeamData.split.available),
    [activeTeamData.split.available],
  )

  const updateRoleFade = useCallback(() => {
    const element = roleScrollerRef.current
    if (element === null) {
      return
    }
    const next = shouldShowHorizontalFade(
      element.scrollLeft,
      element.clientWidth,
      element.scrollWidth,
    )
    setShowRoleFade((current) => (current === next ? current : next))
  }, [])

  useEffect(() => {
    let cancelled = false
    const runUpdate = () => {
      if (!cancelled) {
        updateRoleFade()
      }
    }

    runUpdate()
    const frameId =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(runUpdate)
        : null

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(runUpdate)
    }

    const element = roleScrollerRef.current
    if (element === null) {
      return () => {
        cancelled = true
        if (frameId !== null && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(frameId)
        }
      }
    }

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(runUpdate)
      observer.observe(element)
      return () => {
        cancelled = true
        if (frameId !== null && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(frameId)
        }
        observer.disconnect()
      }
    }

    window.addEventListener('resize', runUpdate)
    return () => {
      cancelled = true
      if (frameId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(frameId)
      }
      window.removeEventListener('resize', runUpdate)
    }
  }, [updateRoleFade, activeAvailableRoleCounts, selectedRole])

  const activeAvailableSorted = useMemo(
    () =>
      sortTendencyRows(
        filterTendencyRowsByRole(activeTeamData.split.available, selectedRole),
        selectedSort,
      ),
    [activeTeamData.split.available, selectedRole, selectedSort],
  )
  const activeLockedSorted = useMemo(
    () =>
      sortTendencyRows(
        filterTendencyRowsByRole(activeTeamData.split.locked, selectedRole),
        selectedSort,
      ),
    [activeTeamData.split.locked, selectedRole, selectedSort],
  )

  if (team1 === null || team2 === null || activeTeamData.team === null) {
    return null
  }

  const activeTeamEntity = activeTeamData.team
  const team1TabId = `${teamTabsBaseId}-tab-team1`
  const team2TabId = `${teamTabsBaseId}-tab-team2`
  const team1PanelId = `${teamTabsBaseId}-panel-team1`
  const team2PanelId = `${teamTabsBaseId}-panel-team2`
  const activeTabId = activeTeam === 'team1' ? team1TabId : team2TabId
  const activePanelId = activeTeam === 'team1' ? team1PanelId : team2PanelId

  const activePickLimit =
    visiblePickCountByTeamId[activeTeamEntity.id] ?? initialVisiblePickCount
  const theirBansKey = `${activeTeamEntity.id}:their`
  const againstBansKey = `${activeTeamEntity.id}:against`
  const theirBansLimit =
    visibleBanCountBySectionKey[theirBansKey] ?? DEFAULT_VISIBLE_TENDENCY_ROWS
  const againstBansLimit =
    visibleBanCountBySectionKey[againstBansKey] ?? DEFAULT_VISIBLE_TENDENCY_ROWS

  function handleShowMorePicks(teamId: string, totalCount: number) {
    setVisiblePickCountByTeamId((current) => ({
      ...current,
      [teamId]: showMoreTendencyRows(
        current[teamId] ?? initialVisiblePickCount,
        totalCount,
      ),
    }))
  }

  function handleCollapsePicks(teamId: string) {
    setVisiblePickCountByTeamId((current) => ({
      ...current,
      [teamId]: collapseTendencyRows(),
    }))
  }

  function handleShowMoreBans(sectionKey: string, totalCount: number) {
    setVisibleBanCountBySectionKey((current) => ({
      ...current,
      [sectionKey]: showMoreTendencyRows(
        current[sectionKey] ?? DEFAULT_VISIBLE_TENDENCY_ROWS,
        totalCount,
      ),
    }))
  }

  function handleCollapseBans(sectionKey: string) {
    setVisibleBanCountBySectionKey((current) => ({
      ...current,
      [sectionKey]: collapseTendencyRows(),
    }))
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

  function handleToggleInfo() {
    setInfoOpen(
      (current) => reduceInfoToggletip(current, { type: 'toggle' }).open,
    )
  }

  return (
    <section
      aria-labelledby={sectionHeadingId}
      className="min-w-0 space-y-3"
    >
      <div className="flex flex-col gap-2.5">
        <div ref={infoContainerRef} className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              id={sectionHeadingId}
              className="mr-auto text-label-small font-semibold tracking-wider text-on-surface-variant uppercase"
            >
              Team tendencies
            </h3>

            <div className="order-3 basis-full medium:order-2 medium:basis-auto">
              <ConnectedButtonGroup
                name={`${teamTabsBaseId}-team`}
                mode="tabs"
                ariaLabel="Select team tendencies"
                options={[
                  {
                    value: 'team1',
                    label: team1.name,
                    accent: 'team1',
                    id: team1TabId,
                    controlsId: team1PanelId,
                  },
                  {
                    value: 'team2',
                    label: team2.name,
                    accent: 'team2',
                    id: team2TabId,
                    controlsId: team2PanelId,
                  },
                ]}
                value={activeTeam}
                onChange={setActiveTeam}
              />
            </div>

            <div className="order-2 medium:order-3">
              <IconButton
                icon="info"
                size="compact"
                label="About Team tendencies"
                aria-expanded={infoOpen}
                aria-controls={infoPopoverId}
                onClick={() => handleToggleInfo()}
              />
            </div>
          </div>

          {infoOpen && (
            <div
              id={infoPopoverId}
              role="region"
              aria-label="About Team tendencies"
              className="rounded-medium border border-outline bg-surface-container-high p-3 text-body-small text-on-surface shadow-level-2"
            >
              <ul className="space-y-1.5 text-on-surface-variant">
                <li>
                  <span className="font-medium text-on-surface">
                    Current roster only:
                  </span>{' '}
                  Games with at least 3 of this series&apos; starting players.
                </li>
                <li>
                  <span className="font-medium text-on-surface">Roles:</span>{' '}
                  Inferred from each player&apos;s picks across the loaded data.
                </li>
                <li>
                  <span className="font-medium text-on-surface">approx.:</span>{' '}
                  Falls back to typical champion roles when a player has fewer
                  than 5 games, no role reaches 60% of their picks, or player
                  data is not loaded.
                </li>
                <li>
                  <span className="font-medium text-on-surface">
                    Low sample:
                  </span>{' '}
                  Shown when a team has fewer than 20 games in the current
                  window.
                </li>
              </ul>
            </div>
          )}
        </div>

        <p className="text-body-small text-on-surface-variant">
          Availability for Game {effectiveGameNumber} of this series
        </p>

        {gameNumbers.length > 1 && (
          <div className="space-y-1">
            <span
              id={gameLabelId}
              className="block text-label-small text-on-surface-variant"
            >
              Game
            </span>
            <div
              role="group"
              aria-labelledby={gameLabelId}
              className="flex flex-wrap items-center gap-1.5"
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
          </div>
        )}

        <div className="space-y-1">
          <span
            id={windowLabelId}
            className="block text-label-small text-on-surface-variant"
          >
            Window
          </span>
          <div
            role="group"
            aria-labelledby={windowLabelId}
            className="flex flex-wrap items-center gap-1.5"
          >
            {windowOptions.map((option) => (
              <FilterChip
                key={option.value}
                selected={effectiveWindow === option.value}
                ariaLabel={option.ariaLabel}
                onClick={() => handleWindowChange(option.value)}
              >
                {option.label}
              </FilterChip>
            ))}
          </div>
        </div>

        {canFilterAnyCurrentRoster && (
          <div className="space-y-1">
            <span
              id={rosterLabelId}
              className="block text-label-small text-on-surface-variant"
            >
              Roster
            </span>
            <div
              role="group"
              aria-labelledby={rosterLabelId}
              className="flex flex-wrap items-center gap-1.5"
            >
              <FilterChip
                selected={currentRosterOnly}
                onClick={() => handleToggleCurrentRoster()}
              >
                Current roster only
              </FilterChip>
            </div>
          </div>
        )}

        <div className="space-y-1">
          <span
            id={sortLabelId}
            className="block text-label-small text-on-surface-variant"
          >
            Sort
          </span>
          <div
            role="group"
            aria-labelledby={sortLabelId}
            className="flex flex-wrap items-center gap-1.5"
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

        <div className="space-y-1">
          <span
            id={roleLabelId}
            className="block text-label-small text-on-surface-variant"
          >
            Role
          </span>
          <div className="relative min-w-0">
            <div
              ref={roleScrollerRef}
              role="group"
              aria-labelledby={roleLabelId}
              onScroll={updateRoleFade}
              className="flex min-w-0 max-w-full flex-nowrap items-center gap-1 overflow-x-auto px-0.5 py-2 scrollbar-none medium:flex-wrap medium:overflow-visible"
            >
              {ROLE_FILTER_OPTIONS.map((role) => {
                const isSelected = selectedRole === role
                return (
                  <FilterChip
                    key={role}
                    selected={isSelected}
                    ariaLabel={formatRoleChipAriaLabel(
                      role,
                      activeAvailableRoleCounts,
                    )}
                    className={
                      isSelected
                        ? '!gap-1 !pl-1 !pr-2 !text-label-medium'
                        : '!px-1.5 !text-label-medium'
                    }
                    onClick={() => setSelectedRole(role)}
                  >
                    {formatRoleChipLabel(role, activeAvailableRoleCounts)}
                  </FilterChip>
                )
              })}
            </div>
            {showRoleFade && (
              <div
                aria-hidden="true"
                data-role-scroll-fade=""
                className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-surface via-surface/80 to-surface/0 medium:hidden"
              />
            )}
          </div>
        </div>
      </div>

      <div
        role="tabpanel"
        id={activePanelId}
        aria-labelledby={activeTabId}
        className="min-w-0"
      >
        <TeamTendencyCard
          team={activeTeamEntity}
          accent={activeTeamData.accent}
          result={activeTeamData.result}
          hasDraftData={effectiveHasDraftActions}
          availableRows={activeAvailableSorted}
          lockedRows={activeLockedSorted}
          selectedRole={selectedRole}
          lockInfoByKey={lockInfoByKey}
          sharedAvailableTopKeys={sharedAvailableTopKeys}
          championsById={championsById}
          visiblePickLimit={activePickLimit}
          theirBansVisibleLimit={theirBansLimit}
          bannedAgainstVisibleLimit={againstBansLimit}
          lockedExpanded={expandedLockedTeamIds.has(activeTeamEntity.id)}
          theirBansExpanded={expandedBanSections.has(theirBansKey)}
          bannedAgainstExpanded={expandedBanSections.has(againstBansKey)}
          onShowMorePicks={() =>
            handleShowMorePicks(
              activeTeamEntity.id,
              activeAvailableSorted.length,
            )
          }
          onCollapsePicks={() => handleCollapsePicks(activeTeamEntity.id)}
          onToggleLocked={() => handleToggleLocked(activeTeamEntity.id)}
          onToggleTheirBans={() => handleToggleBanSection(theirBansKey)}
          onShowMoreTheirBans={() =>
            handleShowMoreBans(
              theirBansKey,
              activeTeamData.result.theirBans.length,
            )
          }
          onCollapseTheirBans={() => handleCollapseBans(theirBansKey)}
          onToggleBannedAgainst={() => handleToggleBanSection(againstBansKey)}
          onShowMoreBannedAgainst={() =>
            handleShowMoreBans(
              againstBansKey,
              activeTeamData.result.bannedAgainstThem.length,
            )
          }
          onCollapseBannedAgainst={() => handleCollapseBans(againstBansKey)}
        />
      </div>
    </section>
  )
}
