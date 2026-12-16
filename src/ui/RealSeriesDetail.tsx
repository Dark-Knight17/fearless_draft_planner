import { useId, useRef, useState } from 'react'
import type { Champion } from '../data/championParser'
import type { ChampionNameResolver } from '../data/championResolver'
import { getForkableGameNumbers, inferBestOf } from '../data/seriesFork'
import type { ImportedSeries } from '../data/seriesImport'
import type { TendencyTimeWindow } from '../data/teamTendencies'
import type { BestOf } from '../engine/types'
import { Button } from './Button'
import { ConfirmDialog } from './ConfirmDialog'
import { WarningIcon } from './DraftIcons'
import { Icon } from './Icon'
import { SelectField } from './SelectField'
import { TeamTendenciesPanel } from './TeamTendenciesPanel'
import {
  formatForkPointOptionLabel,
  getGameRowHeaderMeta,
} from './realSeries'
import type { ScoutingFilterState } from './scoutingFilter'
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
  allSeries: readonly ImportedSeries[]
  hasDraftActions?: boolean
  catalogState: CatalogLoadState
  championsById: ReadonlyMap<string, Champion>
  resolver: ChampionNameResolver | null
  scoutingFilter?: ScoutingFilterState
  onScoutingWindowChange?: (window: TendencyTimeWindow) => void
  onScoutingCurrentRosterChange?: (currentRosterOnly: boolean) => void
  hasActiveSeries: boolean
  onForkSeries: (request: ForkSeriesRequest) => ForkAttemptResult
  onForkSuccess?: () => void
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
    ? 'border-team1-container bg-team1-container'
    : 'border-team2-container bg-team2-container'
  const dotClasses = isEmerald ? 'bg-team1' : 'bg-team2'
  const nameClasses = isEmerald
    ? 'text-on-team1-container'
    : 'text-on-team2-container'

  return (
    <div
      data-team-game-row=""
      className={`flex min-w-0 items-center justify-between gap-2 rounded-small border px-2 py-1.5 medium:px-2.5 ${groupClasses}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${dotClasses}`}
        />
        <span
          title={teamName}
          className={`min-w-0 truncate text-label-medium ${nameClasses}`}
        >
          {teamName}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1 medium:gap-1.5">
        {rawPicks.length === 0 ? (
          <span className="inline-flex items-center gap-1 rounded-small border border-error bg-error-container px-2 py-0.5 text-label-small font-medium text-on-error-container">
            <WarningIcon className="h-3 w-3 shrink-0 text-error" />
            <span>No picks</span>
          </span>
        ) : (
          <ul
            aria-label={`${teamName} Game ${gameNumber} picks`}
            className="flex items-center gap-1 medium:gap-1.5"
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
                      className="h-8 w-8 rounded-small border border-outline-variant bg-surface-container-high object-cover"
                    />
                  ) : (
                    <span
                      title={
                        catalogReady
                          ? `Unmatched champion: ${rawName}`
                          : `Waiting for catalog: ${rawName}`
                      }
                      className="inline-flex h-8 max-w-20 items-center gap-1 rounded-small border border-error bg-error-container px-1.5 text-label-small font-medium text-on-error-container"
                    >
                      <WarningIcon className="h-3 w-3 shrink-0 text-error" />
                      <span className="truncate">{rawName}</span>
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        {rawPicks.length > 0 && rawPicks.length !== 5 && (
          <span className="inline-flex items-center gap-1 rounded-small border border-error bg-error-container px-1.5 py-0.5 text-label-small font-medium text-on-error-container tabular-nums">
            <WarningIcon className="h-3 w-3 shrink-0 text-error" />
            <span>{rawPicks.length}/5</span>
          </span>
        )}
      </div>
    </div>
  )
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
  allSeries,
  hasDraftActions = false,
  catalogState,
  championsById,
  resolver,
  scoutingFilter,
  onScoutingWindowChange,
  onScoutingCurrentRosterChange,
  hasActiveSeries,
  onForkSeries,
  onForkSuccess,
}: RealSeriesDetailProps) {
  const [bestOf, setBestOf] = useState<BestOf>(() => inferBestOf(series))
  const [chosenForkGame, setChosenForkGame] = useState<number | null>(null)
  const [confirmingReplace, setConfirmingReplace] = useState(false)
  const [confirmTrigger, setConfirmTrigger] = useState<HTMLElement | null>(null)
  const [forkErrorMessage, setForkErrorMessage] = useState<string | null>(null)
  const forkDisabledReasonId = useId()
  const forkButtonRef = useRef<HTMLButtonElement>(null)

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
      return
    }

    onForkSuccess?.()
  }

  function handleForkButtonClick() {
    if (!canFork) {
      return
    }

    setForkErrorMessage(null)
    if (hasActiveSeries) {
      setConfirmTrigger(forkButtonRef.current)
      setConfirmingReplace(true)
      return
    }

    executeFork()
  }

  return (
    <div className="min-w-0 space-y-5">
      {series.teams !== null ? (
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-label-large">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-team1">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-team1"
            />
            <span className="min-w-0 break-words">{series.teams[0].name}</span>
          </span>
          <span className="text-label-small font-semibold tracking-wider text-on-surface-variant uppercase">
            vs
          </span>
          <span className="inline-flex min-w-0 items-center gap-1.5 text-team2">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-team2"
            />
            <span className="min-w-0 break-words">{series.teams[1].name}</span>
          </span>
        </div>
      ) : (
        <p className="inline-flex items-center gap-1.5 rounded-small border border-error bg-error-container px-2.5 py-1 text-label-small font-medium text-on-error-container">
          <WarningIcon className="h-3.5 w-3.5 shrink-0 text-error" />
          <span>Team IDs unavailable because no games are recorded.</span>
        </p>
      )}

      <div>
        <h3 className="text-label-small font-semibold tracking-wider text-on-surface-variant uppercase">
          Recorded games ({series.validGameCount} of {series.games.length}{' '}
          usable)
        </h3>

        {series.games.length === 0 || series.teams === null ? (
          <p className="mt-2.5 flex items-center gap-2 rounded-medium border border-error bg-error-container px-3.5 py-4 text-body-small text-on-error-container">
            <WarningIcon className="h-4 w-4 shrink-0 text-error" />
            <span>
              No League of Legends games are recorded for this series.
            </span>
          </p>
        ) : (
          <ol
            aria-label="Imported series games"
            className="mt-2.5 min-w-0 space-y-2.5"
          >
            {series.games.map((game, gameIndex) => {
              const headerMeta = getGameRowHeaderMeta(series, game)
              const [team1, team2] = series.teams!
              const team1Picks = game.picksByTeamId[team1.id] ?? []
              const team2Picks = game.picksByTeamId[team2.id] ?? []

              return (
                <li
                  key={`${game.gameNumber}-${gameIndex}`}
                  data-game-row=""
                  className="min-w-0 space-y-2 rounded-medium border border-outline-variant bg-surface-container-low p-3 expanded:bg-surface-container"
                >
                  <div
                    data-game-row-header=""
                    className="flex min-w-0 items-center gap-1.5 text-label-medium"
                  >
                    {headerMeta.kind === 'warning' ? (
                      <>
                        <WarningIcon className="h-3.5 w-3.5 shrink-0 text-error" />
                        <span className="shrink-0 text-on-surface-variant">
                          {headerMeta.gamePrefix}
                        </span>
                        <span className="min-w-0 truncate text-error">
                          {headerMeta.statusText}
                        </span>
                      </>
                    ) : (
                      <>
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            headerMeta.kind === 'team1'
                              ? 'bg-team1'
                              : 'bg-team2'
                          }`}
                        />
                        <span className="shrink-0 text-on-surface-variant">
                          {headerMeta.gamePrefix}
                        </span>
                        <span
                          title={headerMeta.winnerName}
                          className={`min-w-0 truncate ${
                            headerMeta.kind === 'team1'
                              ? 'text-team1'
                              : 'text-team2'
                          }`}
                        >
                          {headerMeta.winnerName}
                        </span>
                        <span className="shrink-0 text-on-surface-variant">
                          {headerMeta.suffix}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1.5">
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
        )}
      </div>

      <div className="space-y-3.5 rounded-medium border border-outline-variant bg-surface-container-low p-4 expanded:bg-surface-container">
        <h3 className="text-title-small font-semibold text-on-surface">
          Fork into planner
        </h3>

        <div className="grid min-w-0 grid-cols-1 gap-3 medium:grid-cols-[7.5rem_minmax(0,1fr)]">
          <div className="min-w-0">
            <SelectField
              label="Best of"
              value={String(bestOf)}
              onChange={(value) =>
                handleBestOfChange(Number(value) as BestOf)
              }
              options={BEST_OF_VALUES.map((value) => ({
                value: String(value),
                label: `Bo${value}`,
              }))}
              className="min-w-0 w-full"
            />
          </div>

          <div className="min-w-0">
            <SelectField
              label="Fork point"
              disabled={forkableGames.length === 0}
              value={effectiveForkGame === null ? '' : String(effectiveForkGame)}
              onChange={(value) => handleForkGameChange(Number(value))}
              options={
                forkableGames.length === 0
                  ? [{ value: '', label: 'No forkable games' }]
                  : forkableGames.map((gameNumber) => ({
                      value: String(gameNumber),
                      label: formatForkPointOptionLabel(gameNumber),
                    }))
              }
              className="min-w-0 w-full"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5 medium:items-end">
          <Button
            ref={forkButtonRef}
            variant="filled"
            leadingIcon={<Icon name="fork_right" size={18} />}
            disabled={!canFork}
            aria-describedby={
              disabledReason !== null ? forkDisabledReasonId : undefined
            }
            onClick={() => handleForkButtonClick()}
            className="w-full medium:w-auto"
          >
            Fork into planner
          </Button>
          {disabledReason !== null && (
            <p
              id={forkDisabledReasonId}
              className="text-body-small text-on-surface-variant medium:text-right"
            >
              {disabledReason}
            </p>
          )}
        </div>

        <ConfirmDialog
          open={confirmingReplace && canFork}
          title="Replace current series?"
          body="Your current series, draft and pools will be replaced by the imported series. This can't be undone."
          confirmLabel="Replace"
          triggerElement={confirmTrigger}
          onConfirm={() => {
            setConfirmingReplace(false)
            executeFork()
          }}
          onCancel={() => setConfirmingReplace(false)}
        />

        <p
          role="status"
          aria-live="polite"
          className={
            forkErrorMessage === null
              ? 'sr-only'
              : 'flex items-center gap-2 rounded-medium border border-error bg-error-container px-3.5 py-2.5 text-body-small font-medium text-on-error-container'
          }
        >
          {forkErrorMessage !== null && (
            <>
              <WarningIcon className="h-4 w-4 shrink-0 text-error" />
              <span>{forkErrorMessage}</span>
            </>
          )}
        </p>
      </div>
      <TeamTendenciesPanel
        series={series}
        allSeries={allSeries}
        hasDraftActions={hasDraftActions}
        championsById={championsById}
        resolver={resolver}
        selectedWindow={scoutingFilter?.window}
        onWindowChange={onScoutingWindowChange}
        currentRosterOnly={scoutingFilter?.currentRosterOnly}
        onCurrentRosterOnlyChange={onScoutingCurrentRosterChange}
      />
    </div>
  )
}
