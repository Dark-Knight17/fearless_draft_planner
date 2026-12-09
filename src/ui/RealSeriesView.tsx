import { useMemo, useState } from 'react'
import type { Champion } from '../data/championParser'
import { createChampionNameResolver } from '../data/championResolver'
import type { ImportedSeries } from '../data/seriesImport'
import { WarningIcon } from './DraftIcons'
import type { ForkAttemptResult, ForkSeriesRequest } from './RealSeriesDetail'
import { RealSeriesFileLoader } from './RealSeriesFileLoader'
import { RealSeriesList } from './RealSeriesList'
import { SeriesDetailSheet } from './SeriesDetailSheet'
import { filterImportedSeries, listEvents } from './realSeries'
import type { CatalogLoadState } from './useChampionCatalog'
import {
  REQUIRED_CSV_TABLES,
  useImportedSeries,
} from './useImportedSeries'

const PAGE_SIZE = 50

export interface RealSeriesViewProps {
  catalogState: CatalogLoadState
  championsById: ReadonlyMap<string, Champion>
  hasActiveSeries: boolean
  onForkSeries: (request: ForkSeriesRequest) => ForkAttemptResult
}

export function RealSeriesView({
  catalogState,
  championsById,
  hasActiveSeries,
  onForkSeries,
}: RealSeriesViewProps) {
  const {
    importedSeries,
    foundTables,
    fileCount,
    isLoading,
    errorMessage,
    addFiles,
    clearImportedData,
  } = useImportedSeries()

  const [selectedEvent, setSelectedEvent] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [completeOnly, setCompleteOnly] = useState(false)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [openSeries, setOpenSeries] = useState<ImportedSeries | null>(null)
  const [sheetTriggerElement, setSheetTriggerElement] =
    useState<HTMLElement | null>(null)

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

  const openSeriesKey =
    openSeries === null
      ? 'none'
      : `${openSeries.id}-${importedSeries.indexOf(openSeries)}`

  async function handleAddFiles(files: readonly File[]) {
    setVisibleCount(PAGE_SIZE)
    await addFiles(files)
  }

  function handleClear() {
    clearImportedData()
    setSelectedEvent('')
    setSearchQuery('')
    setCompleteOnly(false)
    setVisibleCount(PAGE_SIZE)
    setOpenSeries(null)
    setSheetTriggerElement(null)
  }

  function handleEventChange(nextEvent: string) {
    setSelectedEvent(nextEvent)
    setVisibleCount(PAGE_SIZE)
  }

  function handleSearchQueryChange(nextQuery: string) {
    setSearchQuery(nextQuery)
    setVisibleCount(PAGE_SIZE)
  }

  function handleCompleteOnlyChange(nextCompleteOnly: boolean) {
    setCompleteOnly(nextCompleteOnly)
    setVisibleCount(PAGE_SIZE)
  }

  function handleOpenSeries(
    series: ImportedSeries,
    triggerElement: HTMLElement | null,
  ) {
    setSheetTriggerElement(triggerElement)
    setOpenSeries(series)
  }

  function handleCloseSheet() {
    setOpenSeries(null)
    setSheetTriggerElement(null)
  }

  return (
    <div className="space-y-5">
      <RealSeriesFileLoader
        foundTables={foundTables}
        fileCount={fileCount}
        seriesCount={importedSeries.length}
        isLoading={isLoading}
        errorMessage={errorMessage}
        onAddFiles={handleAddFiles}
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
          onShowMore={() =>
            setVisibleCount((current) => current + PAGE_SIZE)
          }
        />
      )}

      <SeriesDetailSheet
        series={openSeries}
        seriesKey={openSeriesKey}
        triggerElement={sheetTriggerElement}
        catalogState={catalogState}
        championsById={championsById}
        resolver={resolver}
        hasActiveSeries={hasActiveSeries}
        onClose={handleCloseSheet}
        onForkSeries={onForkSeries}
      />
    </div>
  )
}
