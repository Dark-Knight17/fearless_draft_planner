import {
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import type { KeyboardEvent } from 'react'
import type { Champion } from '../data/championParser'
import {
  clearPoolBoard,
  loadPoolBoard,
  savePoolBoard,
} from '../data/poolStorage'
import { buildForkedSeries } from '../data/seriesFork'
import {
  clearSeriesProgress,
  createEmptySavedDraft,
  loadSeriesProgress,
  saveSeriesProgress,
} from '../data/seriesStorage'
import type { SavedDraft, SeriesStorageLike } from '../data/seriesStorage'
import {
  createSeries,
  getLockedChampions,
  getWins,
  isSeriesOver,
  undoLastGame,
} from '../engine/rules'
import type { BestOf, Series } from '../engine/types'
import { DraftBoard } from './DraftBoard'
import { WarningIcon } from './DraftIcons'
import { FearlessVault } from './FearlessVault'
import { PoolsView } from './PoolsView'
import type { ForkAttemptResult, ForkSeriesRequest } from './RealSeriesDetail'
import { RealSeriesView } from './RealSeriesView'
import { SeriesSetup } from './SeriesSetup'
import { SeriesStatusSection } from './SeriesStatusSection'
import { buildDemoScenario } from './demoScenario'
import { draftFromGame } from './draftConversion'
import type { DraftState } from './draftSlots'
import { createInitialPoolState, poolBoardReducer } from './poolBoard'
import type { PoolAction, PoolsByTeam } from './poolBoard'
import { formatForkError } from './realSeries'
import { useChampionCatalog } from './useChampionCatalog'
import { getLockGameMap, getVaultGames } from './vault'

type WorkspaceTab = 'draft' | 'pools' | 'real-series'

const WORKSPACE_TABS: readonly WorkspaceTab[] = [
  'draft',
  'pools',
  'real-series',
]

interface ImportSourceMeta {
  event: string
  stage: string
  forkedAfterGame: number
}

const RESTORED_NOTICE = 'Series restored from this browser.'
const CORRUPTED_NOTICE = "Saved data couldn't be read and was discarded."
const CORRUPTED_POOLS_NOTICE = "Saved pools couldn't be read and were discarded."
const DEMO_HINT =
  'Demo series with invented teams. Try recording Game 3, then open the Pools tab to see the crossed-out champions.'
const SAVE_FAILED_NOTICE =
  "Progress couldn't be saved in this browser. Continuing in memory."

interface InitialSession {
  storage: SeriesStorageLike | undefined
  series: Series | null
  restoredDraft: DraftState | null
  pools: PoolsByTeam | undefined
  notice: string | null
  discardCorruptedOnMount: boolean
  discardPoolsOnMount: boolean
}

function resolveBrowserStorage(): SeriesStorageLike | undefined {
  try {
    const candidate: unknown = globalThis.localStorage
    if (
      typeof candidate === 'object' &&
      candidate !== null &&
      typeof (candidate as SeriesStorageLike).getItem === 'function' &&
      typeof (candidate as SeriesStorageLike).setItem === 'function' &&
      typeof (candidate as SeriesStorageLike).removeItem === 'function'
    ) {
      return candidate as SeriesStorageLike
    }
    return undefined
  } catch {
    return undefined
  }
}

function loadInitialSession(): InitialSession {
  const storage = resolveBrowserStorage()
  const loaded = loadSeriesProgress(storage)

  if (loaded.ok) {
    if (loaded.value === null) {
      return {
        storage,
        series: null,
        restoredDraft: null,
        pools: undefined,
        notice: null,
        discardCorruptedOnMount: false,
        discardPoolsOnMount: true,
      }
    }

    const loadedPools = loadPoolBoard(storage)
    const poolsInvalid =
      !loadedPools.ok &&
      (loadedPools.error.code === 'CorruptedData' ||
        loadedPools.error.code === 'WrongVersion')

    return {
      storage,
      series: loaded.value.series,
      restoredDraft: {
        picks: loaded.value.draft.picks,
        bans: loaded.value.draft.bans,
        selectedSlot: null,
      },
      pools:
        loadedPools.ok && loadedPools.value !== null
          ? loadedPools.value
          : undefined,
      notice: poolsInvalid ? CORRUPTED_POOLS_NOTICE : RESTORED_NOTICE,
      discardCorruptedOnMount: false,
      discardPoolsOnMount: poolsInvalid,
    }
  }

  if (loaded.error.code === 'CorruptedData') {
    return {
      storage,
      series: null,
      restoredDraft: null,
      pools: undefined,
      notice: CORRUPTED_NOTICE,
      discardCorruptedOnMount: true,
      discardPoolsOnMount: true,
    }
  }

  return {
    storage,
    series: null,
    restoredDraft: null,
    pools: undefined,
    notice: null,
    discardCorruptedOnMount: false,
    discardPoolsOnMount: loaded.error.code === 'WrongVersion',
  }
}

export function App() {
  const catalogState = useChampionCatalog()
  const [initialSession] = useState(loadInitialSession)
  const { storage, discardCorruptedOnMount, discardPoolsOnMount } =
    initialSession

  const tabsId = useId()
  const draftTabId = `${tabsId}-draft-tab`
  const poolsTabId = `${tabsId}-pools-tab`
  const realSeriesTabId = `${tabsId}-real-series-tab`
  const draftPanelId = `${tabsId}-draft-panel`
  const poolsPanelId = `${tabsId}-pools-panel`
  const realSeriesPanelId = `${tabsId}-real-series-panel`
  const draftTabRef = useRef<HTMLButtonElement>(null)
  const poolsTabRef = useRef<HTMLButtonElement>(null)
  const realSeriesTabRef = useRef<HTMLButtonElement>(null)

  const [series, setSeries] = useState<Series | null>(initialSession.series)
  const [seriesInstanceId, setSeriesInstanceId] = useState(0)
  const [importSource, setImportSource] = useState<ImportSourceMeta | null>(
    null,
  )
  const [restoredDraft, setRestoredDraft] = useState<DraftState | null>(
    initialSession.restoredDraft,
  )
  const [poolState, dispatchPool] = useReducer(
    poolBoardReducer,
    initialSession.pools,
    createInitialPoolState,
  )
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('draft')
  const [statusAnnouncement, setStatusAnnouncement] = useState<string | null>(
    null,
  )
  const [storageNotice, setStorageNotice] = useState<string | null>(
    initialSession.notice,
  )
  const [showDemoHint, setShowDemoHint] = useState(false)
  const hasShownSaveFailureRef = useRef(false)

  useEffect(() => {
    if (discardCorruptedOnMount) {
      clearSeriesProgress(storage)
    }
    if (discardPoolsOnMount) {
      clearPoolBoard(storage)
    }
  }, [discardCorruptedOnMount, discardPoolsOnMount, storage])

  function saveSeriesToBrowser(nextSeries: Series, nextDraft: SavedDraft) {
    const result = saveSeriesProgress(storage, nextSeries, nextDraft)
    if (!result.ok && !hasShownSaveFailureRef.current) {
      hasShownSaveFailureRef.current = true
      setStorageNotice(SAVE_FAILED_NOTICE)
    }
  }

  function persistSeriesProgress(nextSeries: Series, nextDraft: SavedDraft) {
    if (importSource !== null) {
      return
    }
    saveSeriesToBrowser(nextSeries, nextDraft)
  }

  function handlePoolAction(action: PoolAction) {
    const nextPoolState = poolBoardReducer(poolState, action)
    dispatchPool(action)
    if (importSource === null && nextPoolState.pools !== poolState.pools) {
      const result = savePoolBoard(storage, nextPoolState.pools)
      if (!result.ok && !hasShownSaveFailureRef.current) {
        hasShownSaveFailureRef.current = true
        setStorageNotice(SAVE_FAILED_NOTICE)
      }
    }
  }

  function handleStartSeries(
    bestOf: BestOf,
    team1Name: string,
    team2Name: string,
  ) {
    const nextSeries = createSeries(bestOf, team1Name, team2Name)
    setSeries(nextSeries)
    setSeriesInstanceId((current) => current + 1)
    setImportSource(null)
    setRestoredDraft(null)
    dispatchPool({ type: 'reset' })
    setActiveTab('draft')
    setStatusAnnouncement(null)
    setStorageNotice(null)
    setShowDemoHint(false)
    clearPoolBoard(storage)
    saveSeriesToBrowser(nextSeries, createEmptySavedDraft())
  }

  function handleStartDemo() {
    const demo = buildDemoScenario()
    setSeries(demo.series)
    setSeriesInstanceId((current) => current + 1)
    setImportSource(null)
    setRestoredDraft(null)
    dispatchPool({ type: 'replacePools', pools: demo.pools })
    setActiveTab('draft')
    setStatusAnnouncement(null)
    setStorageNotice(null)
    setShowDemoHint(true)
    saveSeriesToBrowser(demo.series, createEmptySavedDraft())
    const poolsResult = savePoolBoard(storage, demo.pools)
    if (!poolsResult.ok && !hasShownSaveFailureRef.current) {
      hasShownSaveFailureRef.current = true
      setStorageNotice(SAVE_FAILED_NOTICE)
    }
  }

  function handleForkSeries({
    importedSeries,
    bestOf,
    forkAfterGame,
    resolver,
  }: ForkSeriesRequest): ForkAttemptResult {
    const forkResult = buildForkedSeries(
      importedSeries,
      resolver,
      forkAfterGame,
      bestOf,
    )
    if (!forkResult.ok) {
      return {
        ok: false,
        message: formatForkError(forkResult.error),
      }
    }

    const forkedSeries = forkResult.value
    const lockedCount = getLockedChampions(forkedSeries).size

    setSeries(forkedSeries)
    setSeriesInstanceId((current) => current + 1)
    setImportSource({
      event: importedSeries.event.trim(),
      stage: importedSeries.stage.trim(),
      forkedAfterGame: forkAfterGame,
    })
    setRestoredDraft(null)
    dispatchPool({ type: 'reset' })
    setActiveTab('draft')
    setStatusAnnouncement(
      `Forked after Game ${forkAfterGame}. ${lockedCount} ${lockedCount === 1 ? 'champion' : 'champions'} locked.`,
    )
    setStorageNotice(null)
    setShowDemoHint(false)
    clearSeriesProgress(storage)
    clearPoolBoard(storage)

    return { ok: true }
  }

  function handleStartOver() {
    setSeries(null)
    setImportSource(null)
    setRestoredDraft(null)
    dispatchPool({ type: 'reset' })
    setActiveTab('draft')
    setStatusAnnouncement(null)
    setStorageNotice(null)
    setShowDemoHint(false)
    clearSeriesProgress(storage)
    clearPoolBoard(storage)
  }

  function focusAndSelectTab(nextTab: WorkspaceTab) {
    setActiveTab(nextTab)
    const targetRef =
      nextTab === 'draft'
        ? draftTabRef
        : nextTab === 'pools'
          ? poolsTabRef
          : realSeriesTabRef
    targetRef.current?.focus()
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    currentTab: WorkspaceTab,
  ) {
    const currentIndex = WORKSPACE_TABS.indexOf(currentTab)
    if (currentIndex === -1) {
      return
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault()
      const nextTab =
        WORKSPACE_TABS[(currentIndex + 1) % WORKSPACE_TABS.length] ?? 'draft'
      focusAndSelectTab(nextTab)
      return
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      const nextTab =
        WORKSPACE_TABS[
          (currentIndex - 1 + WORKSPACE_TABS.length) % WORKSPACE_TABS.length
        ] ?? 'draft'
      focusAndSelectTab(nextTab)
      return
    }

    if (event.key === 'Home') {
      event.preventDefault()
      focusAndSelectTab('draft')
      return
    }

    if (event.key === 'End') {
      event.preventDefault()
      focusAndSelectTab('real-series')
    }
  }

  function handleDraftChange(nextDraft: SavedDraft) {
    if (series === null) {
      return
    }

    persistSeriesProgress(series, nextDraft)
  }

  function handleRecordGame(nextSeries: Series, announcement: string) {
    setSeries(nextSeries)
    setRestoredDraft(null)
    setStatusAnnouncement(announcement)
    persistSeriesProgress(nextSeries, createEmptySavedDraft())
  }

  function handleUndoLastGame() {
    if (series === null || series.games.length === 0) {
      return
    }

    const removedGame = series.games[series.games.length - 1]
    if (removedGame === undefined) {
      return
    }

    const restored = draftFromGame(removedGame)
    const undoneSeries = undoLastGame(series)
    setRestoredDraft(restored)
    setSeries(undoneSeries)
    setStatusAnnouncement(null)
    persistSeriesProgress(undoneSeries, {
      picks: restored.picks,
      bans: restored.bans,
    })
  }

  const wins = series === null ? null : getWins(series)
  const seriesOver = series === null ? false : isSeriesOver(series)
  const vaultGames = useMemo(
    () => (series === null ? [] : getVaultGames(series)),
    [series],
  )
  const lockGameMap = useMemo(
    () => (series === null ? new Map<string, number>() : getLockGameMap(series)),
    [series],
  )
  const championsById = useMemo(
    () =>
      catalogState.status === 'ready'
        ? new Map(
            catalogState.champions.map((champion) => [champion.id, champion]),
          )
        : new Map<string, Champion>(),
    [catalogState],
  )

  const importSourceLabel =
    importSource === null
      ? null
      : [importSource.event, importSource.stage]
          .filter((value) => value.length > 0)
          .join(' · ')

  return (
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 medium:px-6">
        {storageNotice !== null && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-slate-700/90 bg-slate-900/90 px-4 py-2.5 text-xs text-slate-200"
          >
            <p>{storageNotice}</p>
            <button
              type="button"
              onClick={() => setStorageNotice(null)}
              className="shrink-0 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
            >
              Dismiss
            </button>
          </div>
        )}

        {series === null || wins === null ? (
          <header className="pt-2 text-center">
            <h1 className="text-headline-large text-on-surface">
              Fearless Draft Planner
            </h1>
            <p className="mt-2 text-body-large text-on-surface-variant">
              Plan a League of Legends best-of series with Fearless Draft rules.
            </p>
          </header>
        ) : (
          <>
            <header className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-4 medium:flex-row medium:items-center medium:justify-between">
              <div>
                <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
                  Fearless Draft Planner
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2.5">
                  <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight text-slate-100">
                    <span className="inline-flex items-center gap-1.5 text-emerald-300">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full bg-emerald-400"
                      />
                      {series.team1Name}
                    </span>
                    <span className="rounded-md bg-slate-800/90 px-2 py-0.5 text-base font-bold text-slate-100 tabular-nums">
                      {wins.team1} - {wins.team2}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-amber-300">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full bg-amber-400"
                      />
                      {series.team2Name}
                    </span>
                  </h1>
                  <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-200">
                    Bo{series.bestOf} ·{' '}
                    {seriesOver ? 'Final' : `Game ${series.games.length + 1}`}
                  </span>
                </div>

                {importSource !== null && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-950/40 px-2.5 py-1 font-semibold text-amber-200">
                      <WarningIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span>Imported series: not saved, reload clears it</span>
                    </span>
                    {importSourceLabel !== null &&
                      importSourceLabel.length > 0 && (
                        <span className="rounded-lg border border-slate-700/90 bg-slate-800/80 px-2.5 py-1 font-medium text-slate-200">
                          {importSourceLabel}
                        </span>
                      )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 self-start medium:self-auto">
                {series.games.length > 0 && (
                  <button
                    type="button"
                    onClick={handleUndoLastGame}
                    className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
                  >
                    Undo last game
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleStartOver}
                  className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
                >
                  Start over
                </button>
              </div>
            </header>

            <SeriesStatusSection
              series={series}
              wins={wins}
              isOver={seriesOver}
              statusAnnouncement={statusAnnouncement}
            />

            <FearlessVault
              vaultGames={vaultGames}
              lockedCount={lockGameMap.size}
              teamNames={{
                team1: series.team1Name,
                team2: series.team2Name,
              }}
              championsById={championsById}
            />
          </>
        )}

        <div
          className={
            series === null || wins === null ? 'mt-6 flex justify-center' : 'mt-6'
          }
        >
          <div
            role="tablist"
            aria-label="Planner views"
            className="inline-flex flex-wrap rounded-xl border border-slate-800 bg-slate-900/80 p-1"
          >
            <button
              ref={draftTabRef}
              id={draftTabId}
              type="button"
              role="tab"
              aria-selected={activeTab === 'draft'}
              aria-controls={draftPanelId}
              tabIndex={activeTab === 'draft' ? 0 : -1}
              onClick={() => setActiveTab('draft')}
              onKeyDown={(event) => handleTabKeyDown(event, 'draft')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none ${
                activeTab === 'draft'
                  ? 'bg-slate-100 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-slate-100'
              }`}
            >
              Draft
            </button>
            <button
              ref={poolsTabRef}
              id={poolsTabId}
              type="button"
              role="tab"
              aria-selected={activeTab === 'pools'}
              aria-controls={poolsPanelId}
              tabIndex={activeTab === 'pools' ? 0 : -1}
              onClick={() => setActiveTab('pools')}
              onKeyDown={(event) => handleTabKeyDown(event, 'pools')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none ${
                activeTab === 'pools'
                  ? 'bg-slate-100 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-slate-100'
              }`}
            >
              Pools
            </button>
            <button
              ref={realSeriesTabRef}
              id={realSeriesTabId}
              type="button"
              role="tab"
              aria-selected={activeTab === 'real-series'}
              aria-controls={realSeriesPanelId}
              tabIndex={activeTab === 'real-series' ? 0 : -1}
              onClick={() => setActiveTab('real-series')}
              onKeyDown={(event) => handleTabKeyDown(event, 'real-series')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none ${
                activeTab === 'real-series'
                  ? 'bg-slate-100 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-slate-100'
              }`}
            >
              Real series
            </button>
          </div>
        </div>

        <div
          id={draftPanelId}
          role="tabpanel"
          aria-labelledby={draftTabId}
          hidden={activeTab !== 'draft'}
          className={activeTab === 'draft' ? 'mt-5' : 'mt-5 hidden'}
        >
          {series === null || wins === null ? (
            <SeriesSetup
              onStartSeries={handleStartSeries}
              onStartDemo={handleStartDemo}
            />
          ) : (
            <>
              {showDemoHint && (
                <div
                  role="note"
                  className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-slate-700/90 bg-slate-900/90 px-4 py-2.5 text-xs text-slate-200"
                >
                  <p>{DEMO_HINT}</p>
                  <button
                    type="button"
                    onClick={() => setShowDemoHint(false)}
                    className="shrink-0 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {!seriesOver && catalogState.status === 'loading' && (
                <p
                  role="status"
                  className="rounded-lg border border-slate-800 bg-slate-900/60 px-4 py-12 text-center text-slate-300"
                >
                  Loading champion catalog…
                </p>
              )}

              {!seriesOver && catalogState.status === 'error' && (
                <div
                  role="alert"
                  className="rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-6 text-center text-slate-200"
                >
                  {catalogState.message}
                </div>
              )}

              {!seriesOver && catalogState.status === 'ready' && (
                <DraftBoard
                  key={`${seriesInstanceId}-${series.games.length}`}
                  series={series}
                  champions={catalogState.champions}
                  lockGameMap={lockGameMap}
                  initialDraft={restoredDraft ?? undefined}
                  initialStatusMessage={statusAnnouncement}
                  onDraftChange={handleDraftChange}
                  onRecordGame={handleRecordGame}
                />
              )}
            </>
          )}
        </div>

        <div
          id={poolsPanelId}
          role="tabpanel"
          aria-labelledby={poolsTabId}
          hidden={activeTab !== 'pools'}
          className={activeTab === 'pools' ? 'mt-5' : 'mt-5 hidden'}
        >
          {series === null || wins === null ? (
            <section className="mx-auto mt-4 max-w-xl rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-center shadow-xl shadow-black/30 medium:p-8">
              <h2 className="text-lg font-semibold text-slate-100">
                No active series yet
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Start a new series in the Draft tab or fork an imported match
                from the Real series tab to plan role pools.
              </p>
            </section>
          ) : (
            <>
              {catalogState.status === 'loading' && (
                <p
                  role="status"
                  className="rounded-lg border border-slate-800 bg-slate-900/60 px-4 py-12 text-center text-slate-300"
                >
                  Loading champion catalog…
                </p>
              )}

              {catalogState.status === 'error' && (
                <div
                  role="alert"
                  className="rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-6 text-center text-slate-200"
                >
                  {catalogState.message}
                </div>
              )}

              {catalogState.status === 'ready' && (
                <PoolsView
                  series={series}
                  champions={catalogState.champions}
                  lockGameMap={lockGameMap}
                  poolState={poolState}
                  onPoolAction={handlePoolAction}
                />
              )}
            </>
          )}
        </div>

        <div
          id={realSeriesPanelId}
          role="tabpanel"
          aria-labelledby={realSeriesTabId}
          hidden={activeTab !== 'real-series'}
          className={activeTab === 'real-series' ? 'mt-5' : 'mt-5 hidden'}
        >
          <RealSeriesView
            catalogState={catalogState}
            championsById={championsById}
            hasActiveSeries={series !== null}
            onForkSeries={handleForkSeries}
          />
        </div>
      </main>

      <footer className="border-t border-slate-900 px-4 py-6 text-center text-body-small text-on-surface-variant medium:px-6">
        <p className="mx-auto max-w-3xl">
          Fearless Draft Planner isn't endorsed by Riot Games and doesn't
          reflect the views or opinions of Riot Games or anyone officially
          involved in producing or managing Riot Games properties. Riot Games,
          and all associated properties are trademarks or registered trademarks
          of Riot Games, Inc.
        </p>
      </footer>
    </div>
  )
}
