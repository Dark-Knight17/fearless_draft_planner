import { useId, useMemo, useState } from 'react'
import type { Champion } from '../data/championParser'
import type { ChampionNameResolver } from '../data/championResolver'
import type { ImportedSeries, ImportedTeam } from '../data/seriesImport'
import {
  aggregateTeamTendencies,
  formatTendencyDate,
  formatTendencySampleLine,
  getChampionLockStatus,
  getLockedChampionsForImportedSeries,
  getSeriesCutoffMs,
  type TeamTendenciesResult,
} from '../data/teamTendencies'
import { Button } from './Button'
import { FilterChip } from './FilterChip'
import { Icon } from './Icon'

export const DEFAULT_VISIBLE_TENDENCY_ROWS = 10

export interface TeamTendenciesPanelProps {
  series: ImportedSeries
  allSeries: readonly ImportedSeries[]
  championsById: ReadonlyMap<string, Champion>
  resolver: ChampionNameResolver | null
  initialSelectedGame?: number
  initialExpandedTeamIds?: readonly string[]
}

export interface TeamTendencyCardProps {
  team: ImportedTeam
  accent: 'team1' | 'team2'
  result: TeamTendenciesResult
  lockedChampions: ReadonlySet<string>
  championsById: ReadonlyMap<string, Champion>
  expanded: boolean
  onToggleExpand: () => void
}

export function TeamTendencyCard({
  team,
  accent,
  result,
  lockedChampions,
  championsById,
  expanded,
  onToggleExpand,
}: TeamTendencyCardProps) {
  const headingId = useId()
  const sampleId = useId()

  const dotClasses = accent === 'team1' ? 'bg-team1' : 'bg-team2'
  const teamTextClasses = accent === 'team1' ? 'text-team1' : 'text-team2'
  const sampleLine = formatTendencySampleLine(
    result.gameCount,
    result.dateRange,
  )
  const hasMoreRows = result.rows.length > DEFAULT_VISIBLE_TENDENCY_ROWS
  const visibleRows = expanded
    ? result.rows
    : result.rows.slice(0, DEFAULT_VISIBLE_TENDENCY_ROWS)

  return (
    <section
      aria-labelledby={headingId}
      aria-describedby={sampleId}
      className="@container min-w-0 rounded-medium border border-outline-variant bg-surface-container-low p-3 expanded:bg-surface-container"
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
        className="mt-1 text-body-small text-on-surface-variant"
      >
        {sampleLine}
      </p>

      {result.gameCount > 0 && result.rows.length > 0 && (
        <div className="mt-3 min-w-0">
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
                  className="px-1.5 pb-2 text-right font-medium whitespace-nowrap"
                >
                  Wins
                </th>
                <th
                  scope="col"
                  className="hidden px-2 pb-2 text-right font-medium whitespace-nowrap @[24rem]:table-cell"
                >
                  Last played
                </th>
                <th
                  scope="col"
                  className="pb-2 pl-1.5 text-right font-medium whitespace-nowrap"
                >
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {visibleRows.map((row) => {
                const status = getChampionLockStatus(
                  row.championKey,
                  lockedChampions,
                )
                const isLocked = status === 'Locked'
                const champion =
                  row.championId !== null
                    ? championsById.get(row.championId)
                    : undefined
                const lastPlayedLabel = formatTendencyDate(row.lastPlayedMs)

                return (
                  <tr
                    key={row.championKey}
                    data-tendency-row=""
                    data-lock-status={status}
                    className={
                      isLocked
                        ? 'text-body-small text-on-surface-variant opacity-65'
                        : 'text-body-small text-on-surface'
                    }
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
                          <span className="block truncate font-medium">
                            {row.championName}
                          </span>
                          <span className="block text-label-small text-on-surface-variant @[24rem]:hidden">
                            {lastPlayedLabel}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-1.5 py-2 text-right align-middle tabular-nums whitespace-nowrap">
                      {row.games}
                    </td>
                    <td className="px-1.5 py-2 text-right align-middle tabular-nums whitespace-nowrap">
                      {row.wins}
                    </td>
                    <td className="hidden px-2 py-2 text-right align-middle text-label-small text-on-surface-variant whitespace-nowrap @[24rem]:table-cell">
                      {lastPlayedLabel}
                    </td>
                    <td className="py-2 pl-1.5 text-right align-middle whitespace-nowrap">
                      {isLocked ? (
                        <span className="inline-flex items-center justify-end gap-1 text-label-small font-medium text-on-surface-variant">
                          <Icon name="lock" size={14} className="shrink-0" />
                          <span>Locked</span>
                        </span>
                      ) : (
                        <span className="text-label-small text-on-surface">
                          Available
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {hasMoreRows && (
            <div className="mt-2 flex justify-start">
              <Button
                variant="text"
                aria-label={
                  expanded
                    ? `Show top ${DEFAULT_VISIBLE_TENDENCY_ROWS} champions for ${team.name}`
                    : `Show all champions for ${team.name}`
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
      )}
    </section>
  )
}

export function TeamTendenciesPanel({
  series,
  allSeries,
  championsById,
  resolver,
  initialSelectedGame = 1,
  initialExpandedTeamIds = [],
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

  const [selectedGameNumber, setSelectedGameNumber] = useState<number>(() =>
    gameNumbers.includes(initialSelectedGame)
      ? initialSelectedGame
      : (gameNumbers[0] ?? 1),
  )
  const [expandedTeamIds, setExpandedTeamIds] = useState<ReadonlySet<string>>(
    () => new Set(initialExpandedTeamIds),
  )

  const effectiveGameNumber = gameNumbers.includes(selectedGameNumber)
    ? selectedGameNumber
    : (gameNumbers[0] ?? 1)

  const cutoffMs = getSeriesCutoffMs(series)

  const team1 = series.teams?.[0] ?? null
  const team2 = series.teams?.[1] ?? null

  const team1Tendencies = useMemo(
    () =>
      team1 !== null && cutoffMs !== null
        ? aggregateTeamTendencies(allSeries, team1.id, cutoffMs, {
            resolver,
            championsById,
          })
        : {
            teamId: team1?.id ?? '',
            rows: [],
            gameCount: 0,
            dateRange: null,
          },
    [allSeries, team1, cutoffMs, resolver, championsById],
  )

  const team2Tendencies = useMemo(
    () =>
      team2 !== null && cutoffMs !== null
        ? aggregateTeamTendencies(allSeries, team2.id, cutoffMs, {
            resolver,
            championsById,
          })
        : {
            teamId: team2?.id ?? '',
            rows: [],
            gameCount: 0,
            dateRange: null,
          },
    [allSeries, team2, cutoffMs, resolver, championsById],
  )

  const lockedChampions = useMemo(
    () =>
      getLockedChampionsForImportedSeries(
        series,
        effectiveGameNumber,
        resolver,
      ),
    [series, effectiveGameNumber, resolver],
  )

  if (team1 === null || team2 === null) {
    return null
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
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 @[42rem]:grid-cols-2">
        <TeamTendencyCard
          team={team1}
          accent="team1"
          result={team1Tendencies}
          lockedChampions={lockedChampions}
          championsById={championsById}
          expanded={expandedTeamIds.has(team1.id)}
          onToggleExpand={() => handleToggleExpand(team1.id)}
        />
        <TeamTendencyCard
          team={team2}
          accent="team2"
          result={team2Tendencies}
          lockedChampions={lockedChampions}
          championsById={championsById}
          expanded={expandedTeamIds.has(team2.id)}
          onToggleExpand={() => handleToggleExpand(team2.id)}
        />
      </div>
    </section>
  )
}
