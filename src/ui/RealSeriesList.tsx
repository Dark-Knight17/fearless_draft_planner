import { useMemo } from 'react'
import type { ImportedSeries } from '../data/seriesImport'
import { Button } from './Button'
import { FilterChip } from './FilterChip'
import { Icon } from './Icon'
import { SelectField } from './SelectField'
import { SeriesListItem } from './SeriesListItem'
import { TextField } from './TextField'
import { isCompleteImportedSeries } from './realSeries'

export interface RealSeriesListProps {
  events: readonly string[]
  selectedEvent: string
  searchQuery: string
  completeOnly: boolean
  filteredSeries: readonly ImportedSeries[]
  visibleCount: number
  selectedSeries: ImportedSeries | null
  onEventChange: (event: string) => void
  onSearchQueryChange: (query: string) => void
  onCompleteOnlyChange: (completeOnly: boolean) => void
  onSelectSeries: (series: ImportedSeries) => void
  onShowMore: () => void
}

function formatSeriesDate(scheduledStart: string): string {
  const trimmed = scheduledStart.trim()
  if (trimmed.length === 0) {
    return 'Date unavailable'
  }

  const parsedMs = Date.parse(trimmed)
  if (Number.isNaN(parsedMs)) {
    return trimmed
  }

  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(parsedMs))
}

function getSeriesWarningLabel(series: ImportedSeries): string | null {
  if (series.teams === null || series.games.length === 0) {
    return 'Missing game data'
  }
  if (!isCompleteImportedSeries(series)) {
    return 'Incomplete game data'
  }
  if (
    series.scheduledStart.trim().length === 0 ||
    series.event.trim().length === 0 ||
    series.teamsLabel.trim().length === 0
  ) {
    return 'Missing schedule details'
  }

  return null
}

function getDisplayTeamsLabel(series: ImportedSeries): string {
  if (series.teamsLabel.trim().length > 0) {
    return series.teamsLabel
  }
  if (series.teams !== null) {
    return `${series.teams[0].name} vs ${series.teams[1].name}`
  }

  return 'Teams unavailable'
}

export function RealSeriesList({
  events,
  selectedEvent,
  searchQuery,
  completeOnly,
  filteredSeries,
  visibleCount,
  selectedSeries,
  onEventChange,
  onSearchQueryChange,
  onCompleteOnlyChange,
  onSelectSeries,
  onShowMore,
}: RealSeriesListProps) {
  const eventOptions = useMemo(
    () => [
      { value: '', label: 'All events' },
      ...events.map((eventName) => ({
        value: eventName,
        label: eventName,
      })),
    ],
    [events],
  )

  const visibleSeries = filteredSeries.slice(0, visibleCount)
  const hasMore = visibleCount < filteredSeries.length

  return (
    <section
      aria-label="Imported series list"
      className="flex min-w-0 flex-col rounded-large border border-outline-variant bg-surface-container-high p-4 shadow-level-3 medium:p-5"
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-title-medium font-semibold text-on-surface">
          Imported series
        </h2>
        <span className="shrink-0 rounded-full border border-outline-variant bg-surface-container-high px-2.5 py-0.5 text-label-small font-semibold text-on-surface tabular-nums">
          {filteredSeries.length} series
        </span>
      </div>

      <div className="mt-3.5 min-w-0 space-y-4 rounded-medium border border-outline-variant bg-surface-container-low p-3.5">
        <SelectField
          label="Event"
          value={selectedEvent}
          onChange={onEventChange}
          options={eventOptions}
          className="min-w-0 w-full"
        />

        <TextField
          type="search"
          label="Team search"
          leadingIcon="search"
          value={searchQuery}
          onChange={onSearchQueryChange}
          placeholder="Search teams…"
          className="min-w-0 w-full"
        />

        <div className="py-1">
          <FilterChip
            selected={completeOnly}
            onClick={() => onCompleteOnlyChange(!completeOnly)}
          >
            Complete series only
          </FilterChip>
        </div>
      </div>

      {filteredSeries.length === 0 ? (
        <p className="mt-4 rounded-medium border border-outline-variant bg-surface-container-low px-4 py-8 text-center text-body-small text-on-surface-variant">
          No imported series match the selected filters.
        </p>
      ) : (
        <>
          <ul
            aria-label="Series results"
            className="mt-4 min-w-0 max-h-[36rem] space-y-2 overflow-y-auto pr-1"
          >
            {visibleSeries.map((series, index) => {
              const isSelected = selectedSeries === series
              const warningLabel = getSeriesWarningLabel(series)
              const teamsLabel = getDisplayTeamsLabel(series)
              const rowKey =
                series.id.length > 0
                  ? `${series.id}-${index}`
                  : `missing-id-${index}`

              return (
                <SeriesListItem
                  key={rowKey}
                  dateLabel={formatSeriesDate(series.scheduledStart)}
                  eventLabel={series.event.trim() || 'Unknown event'}
                  stageLabel={series.stage.trim() || 'Stage unavailable'}
                  teamsLabel={teamsLabel}
                  usableGamesCount={series.validGameCount}
                  totalGamesCount={series.games.length}
                  hasMissingData={warningLabel !== null}
                  isSelected={isSelected}
                  onSelect={() => onSelectSeries(series)}
                />
              )
            })}
          </ul>

          {hasMore && (
            <Button
              variant="outlined"
              leadingIcon={<Icon name="expand_more" size={18} />}
              onClick={onShowMore}
              className="mt-3 w-full"
            >
              Show more
            </Button>
          )}
        </>
      )}
    </section>
  )
}
