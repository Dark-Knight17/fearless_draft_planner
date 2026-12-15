import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import type { Champion } from '../data/championParser'
import { createChampionNameResolver } from '../data/championResolver'
import { isHostedSeriesEnabled } from '../data/hostedSeries'
import {
  clearPoolBoard,
  loadPoolBoard,
  savePoolBoard,
} from '../data/poolStorage'
import { buildForkedSeries } from '../data/seriesFork'
import type { ImportedSeries } from '../data/seriesImport'
import {
  clearSeriesProgress,
  createEmptySavedDraft,
  loadSeriesProgress,
  normalizeLinkedTeamIds,
  saveSeriesProgress,
} from '../data/seriesStorage'
import type {
  LinkedTeamIds,
  SavedDraft,
  SeriesStorageLike,
} from '../data/seriesStorage'
import {
  buildImportedTeamDirectory,
  type ImportedTeamSummary,
} from '../data/teamDirectory'
import type { TendencyTimeWindow } from '../data/teamTendencies'
import {
  createSeries,
  getLockedChampions,
  getWins,
  isSeriesOver,
} from '../engine/rules'
import type { BestOf, Series, Team } from '../engine/types'
import { Button } from './Button'
import { ConfirmDialog } from './ConfirmDialog'
import { DraftBoard } from './DraftBoard'
import { FearlessVault } from './FearlessVault'
import { Icon } from './Icon'
import { PoolsView } from './PoolsView'
import { PrimaryTabs } from './PrimaryTabs'
import type { WorkspaceTab } from './PrimaryTabs'
import type { ForkAttemptResult, ForkSeriesRequest } from './RealSeriesDetail'
import { RealSeriesView } from './RealSeriesView'
import type { ScoutingDataLoadProps } from './ScoutingDataLoadNotice'
import { SeriesSettingsDialog } from './SeriesSettingsDialog'
import { SeriesSetup } from './SeriesSetup'
import { SeriesStatusSection } from './SeriesStatusSection'
import { SnackbarHost } from './SnackbarHost'
import { TopAppBar } from './TopAppBar'
import { snackbarReducer } from './snackbarReducer'
import { buildDemoScenario } from './demoScenario'
import {
  getFirstTurnSlot,
  hasAnyFilledSlot,
  resolveFirstPick,
} from './draftSlots'
import type { DraftState } from './draftSlots'
import { createInitialPoolState, poolBoardReducer } from './poolBoard'
import type { PoolAction, PoolsByTeam } from './poolBoard'
import { formatForkError } from './realSeries'
import {
  buildSeriesScoutingContext,
  DEFAULT_SCOUTING_FILTER,
  scoutingFilterReducer,
} from './scoutingFilter'
import { resolveTeamNameAfterLink } from './teamLinkComboboxState'
import { useChampionCatalog } from './useChampionCatalog'
import { useImportedSeries } from './useImportedSeries'
import { getLockGameMap, getVaultGames } from './vault'
import { createUndoResultResolver } from './undoResult'
import { skipActiveViewTransition } from './viewTransition'

interface ImportSourceMeta {
  event: string
  stage: string
  forkedAfterGame: number
  importedSeries: ImportedSeries
}

const HOSTED_DATA_BASE_URL =
  typeof import.meta.env.VITE_HOSTED_DATA_BASE_URL === 'string'
    ? import.meta.env.VITE_HOSTED_DATA_BASE_URL
    : undefined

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
  linkedTeamIds: LinkedTeamIds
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
        linkedTeamIds: {},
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

    const resolvedFirstPick = resolveFirstPick(
      loaded.value.draft.firstPick,
      loaded.value.series,
      loaded.value.series.games.length + 1,
    )
    const restoredDraftBase: DraftState = {
      picks: loaded.value.draft.picks,
      bans: loaded.value.draft.bans,
      firstPick: resolvedFirstPick,
      selectedSlot: null,
    }
    const initialSelectedSlot = hasAnyFilledSlot(restoredDraftBase)
      ? null
      : getFirstTurnSlot(resolvedFirstPick)

    return {
      storage,
      series: loaded.value.series,
      linkedTeamIds: normalizeLinkedTeamIds(loaded.value.linkedTeamIds),
      restoredDraft: {
        ...restoredDraftBase,
        selectedSlot: initialSelectedSlot,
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
      linkedTeamIds: {},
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
    linkedTeamIds: {},
    restoredDraft: null,
    pools: undefined,
    notice: null,
    discardCorruptedOnMount: false,
    discardPoolsOnMount: loaded.error.code === 'WrongVersion',
  }
}

export function App() {
  const catalogState = useChampionCatalog()
  const importedSeriesState = useImportedSeries()
  const [scoutingFilter, dispatchScoutingFilter] = useReducer(
    scoutingFilterReducer,
    DEFAULT_SCOUTING_FILTER,
  )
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

  const [series, setSeries] = useState<Series | null>(initialSession.series)
  const [linkedTeamIds, setLinkedTeamIds] = useState<LinkedTeamIds>(
    initialSession.linkedTeamIds,
  )
  const [seriesInstanceId, setSeriesInstanceId] = useState(0)
  const [importSource, setImportSource] = useState<ImportSourceMeta | null>(
    null,
  )
  const [restoredDraft, setRestoredDraft] = useState<DraftState | null>(
    initialSession.restoredDraft,
  )
  const latestSavedDraftRef = useRef<SavedDraft>(
    initialSession.restoredDraft !== null
      ? {
          picks: initialSession.restoredDraft.picks,
          bans: initialSession.restoredDraft.bans,
          firstPick: initialSession.restoredDraft.firstPick,
        }
      : createEmptySavedDraft(),
  )
  const [seriesSettingsOpen, setSeriesSettingsOpen] = useState(false)
  const [seriesSettingsFocusTeam, setSeriesSettingsFocusTeam] =
    useState<Team | null>(null)
  const [autoFocusFirstTurn, setAutoFocusFirstTurn] = useState(false)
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
    initialSession.notice === RESTORED_NOTICE ? null : initialSession.notice,
  )
  const [snackbar, dispatchSnackbar] = useReducer(snackbarReducer, null)
  const nextSnackbarIdRef = useRef(1)
  const pendingRestoredNoticeRef = useRef(
    initialSession.notice === RESTORED_NOTICE,
  )
  const [showDemoHint, setShowDemoHint] = useState(false)
  const [confirmingStartOver, setConfirmingStartOver] = useState(false)
  const hasShownSaveFailureRef = useRef(false)

  useEffect(() => {
    if (discardCorruptedOnMount) {
      clearSeriesProgress(storage)
    }
    if (discardPoolsOnMount) {
      clearPoolBoard(storage)
    }
  }, [discardCorruptedOnMount, discardPoolsOnMount, storage])

  useEffect(() => {
    if (
      !pendingRestoredNoticeRef.current ||
      catalogState.status === 'loading'
    ) {
      return
    }

    let rafId: number | null = null

    function scheduleShow() {
      if (
        !pendingRestoredNoticeRef.current ||
        document.visibilityState === 'hidden'
      ) {
        return
      }
      rafId = window.requestAnimationFrame(() => {
        rafId = null
        if (!pendingRestoredNoticeRef.current) {
          return
        }
        pendingRestoredNoticeRef.current = false
        const id = nextSnackbarIdRef.current
        nextSnackbarIdRef.current += 1
        dispatchSnackbar({
          type: 'show',
          payload: { id, message: RESTORED_NOTICE },
        })
      })
    }

    function handleVisibilityChange() {
      if (document.visibilityState !== 'hidden' && rafId === null) {
        scheduleShow()
      }
    }

    if (document.visibilityState === 'hidden') {
      document.addEventListener('visibilitychange', handleVisibilityChange)
    } else {
      scheduleShow()
    }

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [catalogState.status])

  function saveSeriesToBrowser(
    nextSeries: Series,
    nextDraft: SavedDraft,
    nextLinkedTeamIds: LinkedTeamIds = linkedTeamIds,
  ) {
    const result = saveSeriesProgress(
      storage,
      nextSeries,
      nextDraft,
      nextLinkedTeamIds,
    )
    if (!result.ok && !hasShownSaveFailureRef.current) {
      hasShownSaveFailureRef.current = true
      setStorageNotice(SAVE_FAILED_NOTICE)
    }
  }

  function persistSeriesProgress(
    nextSeries: Series,
    nextDraft: SavedDraft,
    nextLinkedTeamIds: LinkedTeamIds = linkedTeamIds,
  ) {
    if (importSource !== null) {
      return
    }
    saveSeriesToBrowser(nextSeries, nextDraft, nextLinkedTeamIds)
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

  const handleDismissSnackbar = useCallback((id: number) => {
    dispatchSnackbar({ type: 'dismiss', id })
  }, [])

  function clearSnackbar() {
    pendingRestoredNoticeRef.current = false
    dispatchSnackbar({ type: 'clear' })
  }

  function showSnackbar(
    message: string,
    action?: { label: string; onAction: () => void },
  ) {
    pendingRestoredNoticeRef.current = false
    const id = nextSnackbarIdRef.current
    nextSnackbarIdRef.current += 1
    dispatchSnackbar({ type: 'show', payload: { id, message, action } })
  }

  function handleStartSeries(
    bestOf: BestOf,
    team1Name: string,
    team2Name: string,
    nextLinkedTeamIds?: LinkedTeamIds,
  ) {
    const nextSeries = createSeries(bestOf, team1Name, team2Name)
    const normalizedLinks = normalizeLinkedTeamIds(nextLinkedTeamIds)
    const emptyDraft = createEmptySavedDraft()
    latestSavedDraftRef.current = emptyDraft
    setSeries(nextSeries)
    setLinkedTeamIds(normalizedLinks)
    setSeriesInstanceId((current) => current + 1)
    setImportSource(null)
    setRestoredDraft(null)
    dispatchPool({ type: 'reset' })
    setActiveTab('draft')
    setStatusAnnouncement(null)
    setStorageNotice(null)
    setShowDemoHint(false)
    clearSnackbar()
    saveSeriesToBrowser(nextSeries, emptyDraft, normalizedLinks)
  }

  function handleStartDemo() {
    const demo = buildDemoScenario()
    const emptyDraft = createEmptySavedDraft()
    latestSavedDraftRef.current = emptyDraft
    setSeries(demo.series)
    setLinkedTeamIds({})
    setSeriesInstanceId((current) => current + 1)
    setImportSource(null)
    setRestoredDraft(null)
    dispatchPool({ type: 'replacePools', pools: demo.pools })
    setActiveTab('draft')
    setStatusAnnouncement(null)
    setStorageNotice(null)
    setShowDemoHint(true)
    clearSnackbar()
    saveSeriesToBrowser(demo.series, emptyDraft, {})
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
    const forkedLinks: LinkedTeamIds =
      importedSeries.teams !== null
        ? {
            team1: importedSeries.teams[0].id,
            team2: importedSeries.teams[1].id,
          }
        : {}

    latestSavedDraftRef.current = createEmptySavedDraft()
    setSeries(forkedSeries)
    setLinkedTeamIds(forkedLinks)
    setSeriesInstanceId((current) => current + 1)
    setImportSource({
      event: importedSeries.event.trim(),
      stage: importedSeries.stage.trim(),
      forkedAfterGame: forkAfterGame,
      importedSeries,
    })
    setRestoredDraft(null)
    dispatchPool({ type: 'reset' })
    setActiveTab('draft')
    setStatusAnnouncement(null)
    showSnackbar(
      `Forked after Game ${forkAfterGame}. ${lockedCount} ${lockedCount === 1 ? 'champion' : 'champions'} locked.`,
    )
    setStorageNotice(null)
    setShowDemoHint(false)
    clearSeriesProgress(storage)
    clearPoolBoard(storage)

    return { ok: true }
  }

  function handleStartOver() {
    latestSavedDraftRef.current = createEmptySavedDraft()
    setSeries(null)
    setLinkedTeamIds({})
    setSeriesSettingsOpen(false)
    setSeriesSettingsFocusTeam(null)
    setImportSource(null)
    setRestoredDraft(null)
    dispatchPool({ type: 'reset' })
    setActiveTab('draft')
    setStatusAnnouncement(null)
    setStorageNotice(null)
    setShowDemoHint(false)
    clearSnackbar()
    clearSeriesProgress(storage)
    clearPoolBoard(storage)
  }

  function handleOpenSeriesSettings(focusTeam?: Team) {
    setSeriesSettingsFocusTeam(focusTeam ?? null)
    setSeriesSettingsOpen(true)
  }

  function handleChangeTeamName(team: Team, name: string) {
    if (series === null) {
      return
    }
    const nextSeries: Series =
      team === 'team1'
        ? { ...series, team1Name: name }
        : { ...series, team2Name: name }
    setSeries(nextSeries)
    persistSeriesProgress(nextSeries, latestSavedDraftRef.current, linkedTeamIds)
  }

  function handleChangeLinkedTeamId(
    team: Team,
    teamId: string | null,
    selectedTeam?: ImportedTeamSummary | null,
  ) {
    const nextLinks = normalizeLinkedTeamIds({
      ...linkedTeamIds,
      [team]: teamId ?? undefined,
    })
    setLinkedTeamIds(nextLinks)
    if (series !== null) {
      let nextSeries = series
      if (selectedTeam !== undefined && selectedTeam !== null) {
        const defaultName = team === 'team1' ? 'Team 1' : 'Team 2'
        const currentName = team === 'team1' ? series.team1Name : series.team2Name
        const nextName = resolveTeamNameAfterLink(
          currentName,
          defaultName,
          selectedTeam.name,
        )
        if (nextName !== currentName) {
          nextSeries =
            team === 'team1'
              ? { ...series, team1Name: nextName }
              : { ...series, team2Name: nextName }
          setSeries(nextSeries)
        }
      }
      persistSeriesProgress(nextSeries, latestSavedDraftRef.current, nextLinks)
    }
  }

  function handleDraftChange(nextDraft: SavedDraft) {
    if (series === null) {
      return
    }

    latestSavedDraftRef.current = nextDraft
    persistSeriesProgress(series, nextDraft)
  }

  function handleRecordGame(nextSeries: Series, announcement: string) {
    const emptyDraft = createEmptySavedDraft()
    latestSavedDraftRef.current = emptyDraft
    setSeries(nextSeries)
    setRestoredDraft(null)
    setStatusAnnouncement(null)
    if (!isSeriesOver(nextSeries)) {
      setAutoFocusFirstTurn(true)
    } else {
      setAutoFocusFirstTurn(false)
      window.requestAnimationFrame(() => {
        const mainHeading = document.querySelector('h1')
        if (mainHeading instanceof HTMLElement) {
          mainHeading.focus()
        }
      })
    }
    showSnackbar(announcement, {
      label: 'Undo',
      onAction: () => handleUndoLastGame(nextSeries),
    })
    persistSeriesProgress(nextSeries, emptyDraft)
  }

  const handleDidAutoFocusFirstTurn = useCallback(() => {
    setAutoFocusFirstTurn(false)
  }, [])

  function handleUndoLastGame(seriesToUndo?: Series | null) {
    const result = createUndoResultResolver(series)(seriesToUndo)
    if (result === null) {
      return
    }

    latestSavedDraftRef.current = result.savedDraft
    setRestoredDraft(result.restoredDraft)
    setSeries(result.series)
    setStatusAnnouncement(null)
    showSnackbar(result.announcement)
    persistSeriesProgress(result.series, result.savedDraft)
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
  const championResolver = useMemo(
    () =>
      catalogState.status === 'ready'
        ? createChampionNameResolver(catalogState.champions)
        : null,
    [catalogState],
  )
  const teamDirectory = useMemo(
    () => buildImportedTeamDirectory(importedSeriesState.importedSeries),
    [importedSeriesState.importedSeries],
  )
  const hostedDataEnabled = isHostedSeriesEnabled(HOSTED_DATA_BASE_URL)
  const scoutingDataLoadProps: ScoutingDataLoadProps = {
    isLoading: importedSeriesState.isLoading,
    loadingSource: importedSeriesState.loadingSource,
    errorMessage: importedSeriesState.errorMessage,
    onAddFiles: importedSeriesState.addFiles,
    onLoadHostedData:
      hostedDataEnabled && HOSTED_DATA_BASE_URL !== undefined
        ? () => importedSeriesState.loadHostedData(HOSTED_DATA_BASE_URL)
        : undefined,
  }
  const linkedScoutingContext = useMemo(
    () =>
      series === null
        ? null
        : buildSeriesScoutingContext({
            allSeries: importedSeriesState.importedSeries,
            hasDraftActions: importedSeriesState.hasDraftActions,
            linkedTeamIds,
            forkedImportedSeries: importSource?.importedSeries ?? null,
            resolver: championResolver,
            championsById,
          }),
    [
      series,
      importedSeriesState.importedSeries,
      importedSeriesState.hasDraftActions,
      linkedTeamIds,
      importSource,
      championResolver,
      championsById,
    ],
  )

  const handleScoutingWindowChange = useCallback(
    (window: TendencyTimeWindow) => {
      dispatchScoutingFilter({ type: 'setWindow', window })
    },
    [],
  )
  const handleScoutingCurrentRosterChange = useCallback(
    (currentRosterOnly: boolean) => {
      dispatchScoutingFilter({
        type: 'setCurrentRosterOnly',
        currentRosterOnly,
      })
    },
    [],
  )

  const importSourceLabel =
    importSource === null
      ? null
      : [importSource.event, importSource.stage]
          .filter((value) => value.length > 0)
          .join(' · ')
  const isDraftTabActive = activeTab === 'draft'

  function handleSelectTab(nextTab: WorkspaceTab) {
    skipActiveViewTransition()
    setActiveTab(nextTab)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <TopAppBar
        series={series}
        wins={wins}
        seriesOver={seriesOver}
        importSourceLabel={importSourceLabel}
        isImported={importSource !== null}
        enableViewTransition={isDraftTabActive}
        onOpenSeriesSettings={() => handleOpenSeriesSettings()}
        onUndoLastGame={() => handleUndoLastGame()}
        onStartOver={() => setConfirmingStartOver(true)}
      />
      <div
        className="sticky top-0 z-30 bg-surface"
        style={
          isDraftTabActive ? { viewTransitionName: 'primary-tabs' } : undefined
        }
      >
        <div className="mx-auto w-full max-w-6xl px-4 medium:px-6">
          <PrimaryTabs
            activeTab={activeTab}
            onSelectTab={handleSelectTab}
            tabIds={{
              draft: draftTabId,
              pools: poolsTabId,
              'real-series': realSeriesTabId,
            }}
            panelIds={{
              draft: draftPanelId,
              pools: poolsPanelId,
              'real-series': realSeriesPanelId,
            }}
          />
        </div>
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 medium:px-6">
        {storageNotice !== null && (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between gap-3 rounded-medium bg-error-container px-4 py-2.5 text-body-medium text-on-error-container"
          >
            <p className="flex min-w-0 items-center gap-2">
              <Icon name="warning" size={20} className="shrink-0" />
              <span className="min-w-0">{storageNotice}</span>
            </p>
            <Button
              variant="text"
              onClick={() => setStorageNotice(null)}
              className="shrink-0 text-on-error-container"
            >
              Dismiss
            </Button>
          </div>
        )}

        {series !== null && wins !== null && (
          <>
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
          id={draftPanelId}
          role="tabpanel"
          aria-labelledby={draftTabId}
          hidden={activeTab !== 'draft'}
          className={activeTab === 'draft' ? 'mt-5' : 'mt-5 hidden'}
        >
          {series === null || wins === null ? (
            <>
              <p className="mb-6 text-center text-body-large text-on-surface-variant">
                Plan a League of Legends best-of series with Fearless Draft
                rules.
              </p>
              <SeriesSetup
                teamDirectory={teamDirectory}
                onStartSeries={handleStartSeries}
                onStartDemo={handleStartDemo}
              />
            </>
          ) : (
            <>
              {showDemoHint && (
                <div
                  role="note"
                  className="mb-4 flex items-center justify-between gap-3 rounded-medium border border-outline-variant bg-surface-container-high px-4 py-2.5 text-body-small text-on-surface"
                >
                  <p>{DEMO_HINT}</p>
                  <Button variant="text" onClick={() => setShowDemoHint(false)}>
                    Dismiss
                  </Button>
                </div>
              )}

              {!seriesOver && catalogState.status === 'loading' && (
                <p
                  role="status"
                  className="rounded-small border border-outline-variant bg-surface-container px-4 py-12 text-center text-on-surface-variant"
                >
                  Loading champion catalog…
                </p>
              )}

              {!seriesOver && catalogState.status === 'error' && (
                <div
                  role="alert"
                  className="flex items-center justify-center gap-2 rounded-small border border-error bg-error-container px-4 py-6 text-center text-on-error-container"
                >
                  <Icon name="warning" size={20} className="shrink-0" />
                  <span>{catalogState.message}</span>
                </div>
              )}

              {!seriesOver && catalogState.status === 'ready' && (
                <DraftBoard
                  key={`${seriesInstanceId}-${series.games.length}`}
                  series={series}
                  champions={catalogState.champions}
                  lockGameMap={lockGameMap}
                  isActive={isDraftTabActive}
                  initialDraft={restoredDraft ?? undefined}
                  initialStatusMessage={statusAnnouncement}
                  autoFocusFirstTurn={autoFocusFirstTurn}
                  onDidAutoFocusFirstTurn={handleDidAutoFocusFirstTurn}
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
            <section className="mx-auto mt-4 max-w-xl rounded-large border border-outline-variant bg-surface-container-high p-6 text-center shadow-level-3 medium:p-8">
              <h2 className="text-title-large font-semibold text-on-surface">
                No active series yet
              </h2>
              <p className="mt-2 text-body-medium text-on-surface-variant">
                Start a new series in the Draft tab or fork an imported match
                from the Real series tab to plan role pools.
              </p>
            </section>
          ) : (
            <>
              {catalogState.status === 'loading' && (
                <p
                  role="status"
                  className="rounded-small border border-outline-variant bg-surface-container px-4 py-12 text-center text-on-surface-variant"
                >
                  Loading champion catalog…
                </p>
              )}

              {catalogState.status === 'error' && (
                <div
                  role="alert"
                  className="flex items-center justify-center gap-2 rounded-small border border-error bg-error-container px-4 py-6 text-center text-on-error-container"
                >
                  <Icon name="warning" size={20} className="shrink-0" />
                  <span>{catalogState.message}</span>
                </div>
              )}

              {catalogState.status === 'ready' && (
                <PoolsView
                  series={series}
                  champions={catalogState.champions}
                  lockGameMap={lockGameMap}
                  poolState={poolState}
                  scoutingContext={linkedScoutingContext}
                  scoutingFilter={scoutingFilter}
                  dataLoadProps={scoutingDataLoadProps}
                  onOpenSeriesSettings={handleOpenSeriesSettings}
                  onScoutingWindowChange={handleScoutingWindowChange}
                  onScoutingCurrentRosterChange={
                    handleScoutingCurrentRosterChange
                  }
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
            importedSeriesState={importedSeriesState}
            scoutingFilter={scoutingFilter}
            onScoutingWindowChange={handleScoutingWindowChange}
            onScoutingCurrentRosterChange={handleScoutingCurrentRosterChange}
            hasActiveSeries={series !== null}
            onForkSeries={handleForkSeries}
          />
        </div>
        {series !== null && (
          <SeriesSettingsDialog
            open={seriesSettingsOpen}
            series={series}
            linkedTeamIds={linkedTeamIds}
            teamDirectory={teamDirectory}
            dataLoaded={importedSeriesState.importedSeries.length > 0}
            dataLoadProps={scoutingDataLoadProps}
            focusTeam={seriesSettingsFocusTeam}
            onChangeTeamName={handleChangeTeamName}
            onChangeLinkedTeamId={handleChangeLinkedTeamId}
            onClose={() => {
              if (series !== null) {
                const resolvedTeam1 = series.team1Name.trim() || 'Team 1'
                const resolvedTeam2 = series.team2Name.trim() || 'Team 2'
                if (
                  resolvedTeam1 !== series.team1Name ||
                  resolvedTeam2 !== series.team2Name
                ) {
                  const normalizedSeries: Series = {
                    ...series,
                    team1Name: resolvedTeam1,
                    team2Name: resolvedTeam2,
                  }
                  setSeries(normalizedSeries)
                  persistSeriesProgress(
                    normalizedSeries,
                    latestSavedDraftRef.current,
                    linkedTeamIds,
                  )
                }
              }
              setSeriesSettingsOpen(false)
              setSeriesSettingsFocusTeam(null)
            }}
          />
        )}
        <ConfirmDialog
          open={confirmingStartOver}
          title="Start over?"
          body="This clears the series, the draft in progress and both pool boards from this browser. This can't be undone."
          confirmLabel="Start over"
          onConfirm={() => {
            setConfirmingStartOver(false)
            handleStartOver()
          }}
          onCancel={() => setConfirmingStartOver(false)}
        />
      </main>

      <footer className="border-t border-outline-variant px-4 pt-6 pb-24 text-center text-body-small text-on-surface-variant medium:px-6">
        <p className="mx-auto max-w-3xl">
          Fearless Draft Planner isn't endorsed by Riot Games and doesn't
          reflect the views or opinions of Riot Games or anyone officially
          involved in producing or managing Riot Games properties. Riot Games,
          and all associated properties are trademarks or registered trademarks
          of Riot Games, Inc.
        </p>
      </footer>
      <SnackbarHost
        snackbar={snackbar}
        enableViewTransition={isDraftTabActive}
        onDismiss={handleDismissSnackbar}
      />
    </div>
  )
}
