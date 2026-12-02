import { useMemo, useState } from 'react'
import type { Champion } from '../data/championParser'
import { createChampionNameResolver } from '../data/championResolver'
import type { ImportedSeries } from '../data/seriesImport'
import { WarningIcon } from './DraftIcons'
import { RealSeriesDetail } from './RealSeriesDetail'
import type { ForkAttemptResult, ForkSeriesRequest } from './RealSeriesDetail'
import { RealSeriesFileLoader } from './RealSeriesFileLoader'
import { RealSeriesList } from './RealSeriesList'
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
  const [selectedSeries, setSelectedSeries] = useState<ImportedSeries | null>(
    null,
  )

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

  const activeSelectedSeries =
    selectedSeries !== null && filteredSeries.includes(selectedSeries)
      ? selectedSeries
      : (filteredSeries[0] ?? null)

  const selectedSeriesKey =
    activeSelectedSeries === null
      ? 'none'
      : `${activeSelectedSeries.id}-${importedSeries.indexOf(activeSelectedSeries)}`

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
    setSelectedSeries(null)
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

  return (
    <div className="space-y-5">
      <RealSeriesFileLoader
        foundTables={foundTables}
        fileCount={fileCount}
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
        <div className="grid grid-cols-1 items-start gap-5 expanded:grid-cols-12">
          <div className="min-w-0 expanded:col-span-5">
            <RealSeriesList
              events={events}
              selectedEvent={effectiveSelectedEvent}
              searchQuery={searchQuery}
              completeOnly={completeOnly}
              filteredSeries={filteredSeries}
              visibleCount={visibleCount}
              selectedSeries={activeSelectedSeries}
              onEventChange={handleEventChange}
              onSearchQueryChange={handleSearchQueryChange}
              onCompleteOnlyChange={handleCompleteOnlyChange}
              onSelectSeries={setSelectedSeries}
              onShowMore={() =>
                setVisibleCount((current) => current + PAGE_SIZE)
              }
            />
          </div>

          <div className="min-w-0 expanded:col-span-7">
            {activeSelectedSeries === null ? (
              <section className="rounded-large border border-outline-variant bg-surface-container-high px-4 py-12 text-center text-body-medium text-on-surface-variant">
                Select a series from the list to inspect its games and fork into
                the planner.
              </section>
            ) : (
              <RealSeriesDetail
                key={selectedSeriesKey}
                series={activeSelectedSeries}
                catalogState={catalogState}
                championsById={championsById}
                resolver={resolver}
                hasActiveSeries={hasActiveSeries}
                onForkSeries={onForkSeries}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
