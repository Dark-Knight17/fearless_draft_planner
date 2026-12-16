import { useCallback, useMemo, useState } from 'react'
import type { Champion } from '../data/championParser'
import { createChampionNameResolver } from '../data/championResolver'
import { isHostedSeriesEnabled } from '../data/hostedSeries'
import type { ImportedSeries } from '../data/seriesImport'
import type { TendencyTimeWindow } from '../data/teamTendencies'
import { WarningIcon } from './DraftIcons'
import type { ForkAttemptResult, ForkSeriesRequest } from './RealSeriesDetail'
import { RealSeriesFileLoader } from './RealSeriesFileLoader'
import { RealSeriesList } from './RealSeriesList'
import { SeriesDetailSheet } from './SeriesDetailSheet'
import {
  filterImportedSeries,
  getVisibleSeriesCount,
  listEvents,
} from './realSeries'
import type { ScoutingFilterState } from './scoutingFilter'
import type { CatalogLoadState } from './useChampionCatalog'
import {
  REQUIRED_CSV_TABLES,
  type ImportedSeriesState,
} from './useImportedSeries'

const HOSTED_DATA_BASE_URL =
  typeof import.meta.env.VITE_HOSTED_DATA_BASE_URL === 'string'
    ? import.meta.env.VITE_HOSTED_DATA_BASE_URL
    : undefined

export interface RealSeriesViewProps {
  catalogState: CatalogLoadState
  championsById: ReadonlyMap<string, Champion>
  importedSeriesState: ImportedSeriesState
  scoutingFilter: ScoutingFilterState
  onScoutingWindowChange: (window: TendencyTimeWindow) => void
  onScoutingCurrentRosterChange: (currentRosterOnly: boolean) => void
  hasActiveSeries: boolean
  onForkSeries: (request: ForkSeriesRequest) => ForkAttemptResult
}

export function RealSeriesView({
  catalogState,
  championsById,
  importedSeriesState,
  scoutingFilter,
  onScoutingWindowChange,
  onScoutingCurrentRosterChange,
  hasActiveSeries,
  onForkSeries,
}: RealSeriesViewProps) {
  const {
    importedSeries,
    hasDraftActions,
    foundTables,
    fileCount,
    isLoading,
    loadingSource,
    errorMessage,
    addFiles,
    loadHostedData,
    clearImportedData,
  } = importedSeriesState

  const [selectedEvent, setSelectedEvent] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [completeOnly, setCompleteOnly] = useState(false)
  const [loadedBatches, setLoadedBatches] = useState(1)
  const [openSeries, setOpenSeries] = useState<ImportedSeries | null>(null)
  const [sheetTriggerElement, setSheetTriggerElement] =
    useState<HTMLElement | null>(null)

  const hostedEnabled = isHostedSeriesEnabled(HOSTED_DATA_BASE_URL)

  const resolver = useMemo(
    () =>
      catalogState.status === 'ready'
        ? createChampionNameResolver(catalogState.champions)
        : null,
    [catalogState],
  )

  const events = useMemo(() => listEvents(importedSeries), [importedSeries])
  const effectiveSelectedEvent = events.includes(selectedEvent)
    ? selectedEvent
    : ''

  const filteredSeries = useMemo(
    () =>
      filterImportedSeries(importedSeries, {
        event: effectiveSelectedEvent || null,
        query: searchQuery,
        completeOnly,
      }),
    [importedSeries, effectiveSelectedEvent, searchQuery, completeOnly],
  )

  const visibleCount = getVisibleSeriesCount(
    filteredSeries.length,
    loadedBatches,
  )

  const openSeriesKey =
    openSeries === null
      ? 'none'
      : `${openSeries.id}-${importedSeries.indexOf(openSeries)}`

  async function handleAddFiles(files: readonly File[]) {
    setLoadedBatches(1)
    await addFiles(files)
  }

  async function handleLoadHostedData() {
    if (HOSTED_DATA_BASE_URL === undefined) {
      return
    }
    setLoadedBatches(1)
    setOpenSeries(null)
    setSheetTriggerElement(null)
    await loadHostedData(HOSTED_DATA_BASE_URL)
  }

  function handleClear() {
    clearImportedData()
    setSelectedEvent('')
    setSearchQuery('')
    setCompleteOnly(false)
    setLoadedBatches(1)
    setOpenSeries(null)
    setSheetTriggerElement(null)
  }

  function handleEventChange(nextEvent: string) {
    setSelectedEvent(nextEvent)
    setLoadedBatches(1)
  }

  function handleSearchQueryChange(nextQuery: string) {
    setSearchQuery(nextQuery)
    setLoadedBatches(1)
  }

  function handleCompleteOnlyChange(nextCompleteOnly: boolean) {
    setCompleteOnly(nextCompleteOnly)
    setLoadedBatches(1)
  }

  const handleLoadMore = useCallback(() => {
    setLoadedBatches((current) => current + 1)
  }, [])

  const handleOpenSeries = useCallback(
    (series: ImportedSeries, triggerElement: HTMLElement | null) => {
      setSheetTriggerElement(triggerElement)
      setOpenSeries(series)
    },
    [],
  )

  function handleCloseSheet() {
    setOpenSeries(null)
    setSheetTriggerElement(null)
  }

  return (
    <div className="space-y-5">
      <RealSeriesFileLoader
        foundTables={foundTables}
        hasDraftActions={hasDraftActions}
        fileCount={fileCount}
        seriesCount={importedSeries.length}
        isLoading={isLoading}
        loadingSource={loadingSource}
        errorMessage={errorMessage}
        onAddFiles={handleAddFiles}
        onLoadHostedData={hostedEnabled ? handleLoadHostedData : undefined}
        onClear={handleClear}
      />

      {catalogState.status === 'loading' && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-medium border border-outline-variant bg-surface-container-high px-4 py-3 text-body-small text-on-surface"
        >
          Data Dragon champion catalog is still loading. Please wait for it to
          finish before matching and forking champions.
        </p>
      )}

      {catalogState.status === 'error' && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-medium border border-error bg-error-container px-4 py-3 text-body-small font-medium text-on-error-container"
        >
          <WarningIcon className="mt-0.5 h-4 w-4 shrink-0 text-error" />
          <p>
            Data Dragon champion catalog isn't ready: {catalogState.message}{' '}
            Waiting for a valid catalog before champion names can be resolved.
          </p>
        </div>
      )}

      {foundTables.size === REQUIRED_CSV_TABLES.length && (
        <RealSeriesList
          events={events}
          selectedEvent={effectiveSelectedEvent}
          searchQuery={searchQuery}
          completeOnly={completeOnly}
          filteredSeries={filteredSeries}
          visibleCount={visibleCount}
          onEventChange={handleEventChange}
          onSearchQueryChange={handleSearchQueryChange}
          onCompleteOnlyChange={handleCompleteOnlyChange}
          onOpenSeries={handleOpenSeries}
          onLoadMore={handleLoadMore}
        />
      )}

      <SeriesDetailSheet
        series={openSeries}
        allSeries={importedSeries}
        hasDraftActions={hasDraftActions}
        seriesKey={openSeriesKey}
        triggerElement={sheetTriggerElement}
        catalogState={catalogState}
        championsById={championsById}
        resolver={resolver}
        scoutingFilter={scoutingFilter}
        onScoutingWindowChange={onScoutingWindowChange}
        onScoutingCurrentRosterChange={onScoutingCurrentRosterChange}
        hasActiveSeries={hasActiveSeries}
        onClose={handleCloseSheet}
        onForkSeries={onForkSeries}
      />
    </div>
  )
}
