import { useId } from 'react'
import type { ImportedSeries } from '../data/seriesImport'
import { WarningIcon } from './DraftIcons'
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
  const controlsId = useId()
  const eventSelectId = `${controlsId}-event`
  const searchInputId = `${controlsId}-search`
  const completeCheckboxId = `${controlsId}-complete`

  const visibleSeries = filteredSeries.slice(0, visibleCount)
  const hasMore = visibleCount < filteredSeries.length

  return (
    <section
      aria-label="Imported series list"
      className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-lg shadow-black/20 medium:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-100">
          Imported series
        </h2>
        <span className="rounded-full border border-slate-700 bg-slate-800/90 px-2.5 py-0.5 text-xs font-semibold text-slate-200 tabular-nums">
          {filteredSeries.length} series
        </span>
      </div>

      <div className="mt-3.5 space-y-3 rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5">
        <div>
          <label
            htmlFor={eventSelectId}
            className="block text-xs font-semibold tracking-wider text-slate-400 uppercase"
          >
            Event
          </label>
          <select
            id={eventSelectId}
            value={selectedEvent}
            onChange={(event) => onEventChange(event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-slate-400 focus:outline-none"
          >
            <option value="">All events</option>
            {events.map((eventName) => (
              <option key={eventName} value={eventName}>
                {eventName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={searchInputId}
            className="block text-xs font-semibold tracking-wider text-slate-400 uppercase"
          >
            Team search
          </label>
          <input
            id={searchInputId}
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
            placeholder="Search teams…"
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-slate-400 focus:outline-none"
          />
        </div>

        <label
          htmlFor={completeCheckboxId}
          className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-200 select-none"
        >
          <input
            id={completeCheckboxId}
            type="checkbox"
            checked={completeOnly}
            onChange={(event) => onCompleteOnlyChange(event.target.checked)}
            className="h-4 w-4 rounded border-slate-600 bg-slate-950 accent-emerald-400 focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
          />
          <span>Complete series only</span>
        </label>
      </div>

      {filteredSeries.length === 0 ? (
        <p className="mt-4 rounded-xl border border-slate-800/80 bg-slate-950/50 px-4 py-8 text-center text-xs text-slate-400">
          No imported series match the selected filters.
        </p>
      ) : (
        <>
          <ul
            aria-label="Series results"
            className="mt-4 max-h-[36rem] space-y-2 overflow-y-auto pr-1"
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
                <li key={rowKey}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectSeries(series)}
                    className={`w-full rounded-xl border px-3.5 py-3 text-left transition focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none ${
                      isSelected
                        ? 'border-slate-200 bg-slate-800/95 text-slate-50 shadow-sm'
                        : 'border-slate-800/90 bg-slate-950/65 text-slate-200 hover:border-slate-600 hover:bg-slate-900/90'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span>{formatSeriesDate(series.scheduledStart)}</span>
                      <span className="rounded-md border border-slate-700/80 bg-slate-900 px-2 py-0.5 font-medium text-slate-300 tabular-nums">
                        {series.validGameCount} of {series.games.length} games
                        usable
                      </span>
                    </div>

                    <p className="mt-1.5 text-sm font-semibold text-slate-100">
                      {teamsLabel}
                    </p>

                    <p className="mt-0.5 text-xs text-slate-400">
                      {series.event.trim() || 'Unknown event'}
                      {' · '}
                      {series.stage.trim() || 'Stage unavailable'}
                    </p>

                    {warningLabel !== null && (
                      <span className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-950/40 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                        <WarningIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <span>{warningLabel}</span>
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>

          {hasMore && (
            <button
              type="button"
              onClick={onShowMore}
              className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
            >
              Show more
            </button>
          )}
        </>
      )}
    </section>
  )
}
