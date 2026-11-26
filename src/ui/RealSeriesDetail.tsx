import { useId, useState } from 'react'
import type { Champion } from '../data/championParser'
import type { ChampionNameResolver } from '../data/championResolver'
import { getForkableGameNumbers, inferBestOf } from '../data/seriesFork'
import type { ImportedGame, ImportedSeries } from '../data/seriesImport'
import type { BestOf } from '../engine/types'
import { WarningIcon } from './DraftIcons'
import type { CatalogLoadState } from './useChampionCatalog'

export interface ForkSeriesRequest {
  importedSeries: ImportedSeries
  bestOf: BestOf
  forkAfterGame: number
  resolver: ChampionNameResolver
}

export type ForkAttemptResult = { ok: true } | { ok: false; message: string }

export interface RealSeriesDetailProps {
  series: ImportedSeries
  catalogState: CatalogLoadState
  championsById: ReadonlyMap<string, Champion>
  resolver: ChampionNameResolver | null
  hasActiveSeries: boolean
  onForkSeries: (request: ForkSeriesRequest) => ForkAttemptResult
}

const BEST_OF_VALUES: readonly BestOf[] = [1, 3, 5]

interface TeamGamePicksProps {
  accent: 'emerald' | 'amber'
  teamName: string
  gameNumber: number
  rawPicks: readonly string[]
  resolver: ChampionNameResolver | null
  championsById: ReadonlyMap<string, Champion>
  catalogReady: boolean
}

function TeamGamePicks({
  accent,
  teamName,
  gameNumber,
  rawPicks,
  resolver,
  championsById,
  catalogReady,
}: TeamGamePicksProps) {
  const isEmerald = accent === 'emerald'
  const groupClasses = isEmerald
    ? 'border-emerald-500/30 bg-emerald-950/20'
    : 'border-amber-500/30 bg-amber-950/20'
  const dotClasses = isEmerald ? 'bg-emerald-400' : 'bg-amber-400'
  const nameClasses = isEmerald ? 'text-emerald-200' : 'text-amber-200'

  return (
    <div
      className={`inline-flex items-center gap-2.5 rounded-lg border px-2.5 py-1.5 ${groupClasses}`}
    >
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${nameClasses}`}
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${dotClasses}`}
        />
        <span>{teamName}</span>
      </span>

      {rawPicks.length === 0 ? (
        <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-950/35 px-2 py-0.5 text-[11px] font-medium text-amber-200">
          <WarningIcon className="h-3 w-3 shrink-0 text-amber-300" />
          <span>No picks recorded</span>
        </span>
      ) : (
        <ul
          aria-label={`${teamName} Game ${gameNumber} picks`}
          className="flex items-center gap-1.5"
        >
          {rawPicks.map((rawName, pickIndex) => {
            const matchedId = resolver === null ? null : resolver(rawName)
            const champion =
              matchedId === null ? undefined : championsById.get(matchedId)

            return (
              <li key={`${rawName}-${pickIndex}`} className="shrink-0">
                {champion !== undefined ? (
                  <img
                    src={champion.iconUrl}
                    alt={champion.name}
                    title={champion.name}
                    loading="lazy"
                    width={32}
                    height={32}
                    className="h-8 w-8 rounded-md border border-slate-700/80 bg-slate-800 object-cover"
                  />
                ) : (
                  <span
                    title={
                      catalogReady
                        ? `Unmatched champion: ${rawName}`
                        : `Waiting for catalog: ${rawName}`
                    }
                    className="inline-flex h-8 max-w-28 items-center gap-1 rounded-md border border-amber-500/45 bg-amber-950/40 px-1.5 text-[11px] font-medium text-amber-200"
                  >
                    <WarningIcon className="h-3 w-3 shrink-0 text-amber-300" />
                    <span className="truncate">{rawName}</span>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {rawPicks.length > 0 && rawPicks.length !== 5 && (
        <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-950/35 px-1.5 py-0.5 text-[11px] font-medium text-amber-200 tabular-nums">
          <WarningIcon className="h-3 w-3 shrink-0 text-amber-300" />
          <span>{rawPicks.length}/5</span>
        </span>
      )}
    </div>
  )
}

function getGameWinnerMeta(series: ImportedSeries, game: ImportedGame) {
  if (!game.finished) {
    return {
      kind: 'warning' as const,
      label: `Game ${game.gameNumber} · Unfinished`,
    }
  }

  if (series.teams !== null) {
    if (game.winnerTeamId === series.teams[0].id) {
      return {
        kind: 'team1' as const,
        label: `Game ${game.gameNumber} · ${series.teams[0].name} won`,
      }
    }
    if (game.winnerTeamId === series.teams[1].id) {
      return {
        kind: 'team2' as const,
        label: `Game ${game.gameNumber} · ${series.teams[1].name} won`,
      }
    }
  }

  return {
    kind: 'warning' as const,
    label: `Game ${game.gameNumber} · Winner missing`,
  }
}

function getForkDisabledReason(
  series: ImportedSeries,
  catalogState: CatalogLoadState,
  bestOf: BestOf,
  forkableGames: readonly number[],
): string | null {
  if (catalogState.status === 'loading') {
    return 'Waiting for Data Dragon champion catalog…'
  }
  if (catalogState.status === 'error') {
    return 'Champion catalog unavailable — reload once connected to fork.'
  }
  if (series.teams === null || series.games.length === 0) {
    return 'No recorded League of Legends games in this series.'
  }
  if (series.validGameCount === 0) {
    return 'Game 1 is incomplete (requires a finished winner and 5 picks per team).'
  }
  if (forkableGames.length === 0) {
    return bestOf === 1
      ? 'A Bo1 series is already over after Game 1 — select Bo3 or Bo5 to fork.'
      : `The series is already over under Bo${bestOf} — select a longer format to fork.`
  }

  return null
}

export function RealSeriesDetail({
  series,
  catalogState,
  championsById,
  resolver,
  hasActiveSeries,
  onForkSeries,
}: RealSeriesDetailProps) {
  const controlsId = useId()
  const bestOfSelectId = `${controlsId}-best-of`
  const forkGameSelectId = `${controlsId}-fork-game`

  const [bestOf, setBestOf] = useState<BestOf>(() => inferBestOf(series))
  const [chosenForkGame, setChosenForkGame] = useState<number | null>(null)
  const [confirmingReplace, setConfirmingReplace] = useState(false)
  const [forkErrorMessage, setForkErrorMessage] = useState<string | null>(null)

  const forkableGames = getForkableGameNumbers(series, bestOf)
  const effectiveForkGame =
    chosenForkGame !== null && forkableGames.includes(chosenForkGame)
      ? chosenForkGame
      : (forkableGames[forkableGames.length - 1] ?? null)

  const disabledReason = getForkDisabledReason(
    series,
    catalogState,
    bestOf,
    forkableGames,
  )
  const canFork =
    disabledReason === null && effectiveForkGame !== null && resolver !== null

  function handleBestOfChange(nextBestOf: BestOf) {
    setBestOf(nextBestOf)
    setConfirmingReplace(false)
    setForkErrorMessage(null)
  }

  function handleForkGameChange(nextGameNumber: number) {
    setChosenForkGame(nextGameNumber)
    setConfirmingReplace(false)
    setForkErrorMessage(null)
  }

  function executeFork() {
    if (!canFork || effectiveForkGame === null || resolver === null) {
      return
    }

    const result = onForkSeries({
      importedSeries: series,
      bestOf,
      forkAfterGame: effectiveForkGame,
      resolver,
    })

    if (!result.ok) {
      setForkErrorMessage(result.message)
    }
  }

  function handleForkButtonClick() {
    if (!canFork) {
      return
    }

    setForkErrorMessage(null)
    if (hasActiveSeries) {
      setConfirmingReplace(true)
      return
    }

    executeFork()
  }

  return (
    <section
      aria-label="Selected imported series details"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-lg shadow-black/20 medium:p-5"
    >
      <header className="border-b border-slate-800/80 pb-4">
        <p className="text-xs font-medium text-slate-400">
          {series.event.trim() || 'Unknown event'}
          {' · '}
          {series.stage.trim() || 'Stage unavailable'}
        </p>

        {series.teams !== null ? (
          <h2 className="mt-1.5 flex flex-wrap items-center gap-2.5 text-lg font-semibold text-slate-100">
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400"
              />
              <span>{series.teams[0].name}</span>
            </span>
            <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              vs
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400"
              />
              <span>{series.teams[1].name}</span>
            </span>
          </h2>
        ) : (
          <div className="mt-1.5 space-y-1.5">
            <h2 className="text-lg font-semibold text-slate-100">
              {series.teamsLabel.trim() || 'Teams unavailable'}
            </h2>
            <p className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-950/40 px-2.5 py-1 text-xs font-medium text-amber-200">
              <WarningIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>Team IDs unavailable because no games are recorded.</span>
            </p>
          </div>
        )}
      </header>

      <div className="mt-4">
        <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
          Recorded games ({series.validGameCount} of {series.games.length}{' '}
          usable)
        </h3>

        {series.games.length === 0 || series.teams === null ? (
          <p className="mt-2.5 flex items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-950/50 px-3.5 py-4 text-xs text-slate-300">
            <WarningIcon className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              No League of Legends games are recorded for this series.
            </span>
          </p>
        ) : (
          <div className="mt-2.5 overflow-x-auto pb-1">
            <ol
              aria-label="Imported series games"
              className="min-w-max space-y-2"
            >
              {series.games.map((game, gameIndex) => {
                const winnerMeta = getGameWinnerMeta(series, game)
                const [team1, team2] = series.teams!
                const team1Picks = game.picksByTeamId[team1.id] ?? []
                const team2Picks = game.picksByTeamId[team2.id] ?? []

                let winnerBadgeClasses =
                  'border-amber-500/40 bg-amber-950/35 text-amber-200'
                if (winnerMeta.kind === 'team1') {
                  winnerBadgeClasses =
                    'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                } else if (winnerMeta.kind === 'team2') {
                  winnerBadgeClasses =
                    'border-amber-500/35 bg-amber-950/30 text-amber-200'
                }

                return (
                  <li
                    key={`${game.gameNumber}-${gameIndex}`}
                    className="flex items-center gap-3 rounded-xl border border-slate-800/90 bg-slate-950/65 px-3 py-2"
                  >
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${winnerBadgeClasses}`}
                    >
                      {winnerMeta.kind === 'warning' ? (
                        <WarningIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            winnerMeta.kind === 'team1'
                              ? 'bg-emerald-400'
                              : 'bg-amber-400'
                          }`}
                        />
                      )}
                      <span>{winnerMeta.label}</span>
                    </span>

                    <div className="flex items-center gap-2.5">
                      <TeamGamePicks
                        accent="emerald"
                        teamName={team1.name}
                        gameNumber={game.gameNumber}
                        rawPicks={team1Picks}
                        resolver={resolver}
                        championsById={championsById}
                        catalogReady={catalogState.status === 'ready'}
                      />
                      <TeamGamePicks
                        accent="amber"
                        teamName={team2.name}
                        gameNumber={game.gameNumber}
                        rawPicks={team2Picks}
                        resolver={resolver}
                        championsById={championsById}
                        catalogReady={catalogState.status === 'ready'}
                      />
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        )}
      </div>

      <div className="mt-5 space-y-3.5 rounded-xl border border-slate-800/90 bg-slate-950/65 p-4">
        <h3 className="text-sm font-semibold text-slate-100">
          Fork into planner
        </h3>

        <div className="grid gap-3 medium:grid-cols-2">
          <div>
            <label
              htmlFor={bestOfSelectId}
              className="block text-xs font-semibold tracking-wider text-slate-400 uppercase"
            >
              Best of
            </label>
            <select
              id={bestOfSelectId}
              value={bestOf}
              onChange={(event) =>
                handleBestOfChange(Number(event.target.value) as BestOf)
              }
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-slate-400 focus:outline-none"
            >
              {BEST_OF_VALUES.map((value) => (
                <option key={value} value={value}>
                  Bo{value}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor={forkGameSelectId}
              className="block text-xs font-semibold tracking-wider text-slate-400 uppercase"
            >
              Fork point
            </label>
            <select
              id={forkGameSelectId}
              disabled={forkableGames.length === 0}
              value={effectiveForkGame ?? ''}
              onChange={(event) =>
                handleForkGameChange(Number(event.target.value))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {forkableGames.length === 0 ? (
                <option value="">No forkable games</option>
              ) : (
                forkableGames.map((gameNumber) => (
                  <option key={gameNumber} value={gameNumber}>
                    Fork after game {gameNumber}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={!canFork}
            onClick={handleForkButtonClick}
            className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-400"
          >
            Fork into planner
          </button>

          {disabledReason !== null && (
            <p className="inline-flex items-center gap-1.5 text-xs text-slate-300">
              <WarningIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>{disabledReason}</span>
            </p>
          )}
        </div>

        {confirmingReplace && canFork && (
          <div
            role="group"
            aria-label="Confirm replacing current series"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/45 bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-100"
          >
            <p className="inline-flex items-center gap-2 font-medium">
              <WarningIcon className="h-4 w-4 shrink-0 text-amber-300" />
              <span>This replaces your current series. Replace it?</span>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmingReplace(false)
                  executeFork()
                }}
                className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-300 focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReplace(false)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <p
          role="status"
          aria-live="polite"
          className={
            forkErrorMessage === null
              ? 'sr-only'
              : 'flex items-center gap-2 rounded-xl border border-amber-500/45 bg-amber-950/35 px-3.5 py-2.5 text-xs font-medium text-amber-100'
          }
        >
          {forkErrorMessage !== null && (
            <>
              <WarningIcon className="h-4 w-4 shrink-0 text-amber-300" />
              <span>{forkErrorMessage}</span>
            </>
          )}
        </p>
      </div>
    </section>
  )
}
