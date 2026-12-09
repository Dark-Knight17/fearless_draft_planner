import { memo } from 'react'
import type { ImportedSeries } from '../data/seriesImport'
import { Icon } from './Icon'
import { getSeriesListItemClasses } from './seriesListItemClasses'

const SERIES_LIST_ITEM_CLASSES = getSeriesListItemClasses()

export interface SeriesListItemProps {
  series: ImportedSeries
  dateLabel: string
  eventLabel: string
  stageLabel: string
  teamsLabel: string
  usableGamesCount: number
  totalGamesCount: number
  hasMissingData: boolean
  onOpen: (series: ImportedSeries, triggerElement: HTMLElement | null) => void
}

export const SeriesListItem = memo(function SeriesListItem({
  series,
  dateLabel,
  eventLabel,
  stageLabel,
  teamsLabel,
  usableGamesCount,
  totalGamesCount,
  hasMissingData,
  onOpen,
}: SeriesListItemProps) {
  return (
    <li>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={(event) => onOpen(series, event.currentTarget)}
        className={SERIES_LIST_ITEM_CLASSES}
      >
        <span className="min-w-0 flex-1 space-y-0.5">
          <span className="block truncate text-label-small text-on-surface-variant">
            {dateLabel} · {eventLabel} · {stageLabel}
          </span>
          <span
            title={teamsLabel}
            className="block truncate text-body-large"
          >
            {teamsLabel}
          </span>
          <span className="flex items-center gap-1.5 text-body-medium text-on-surface-variant">
            {hasMissingData && (
              <Icon
                name="warning"
                size={16}
                className="shrink-0 text-warning"
              />
            )}
            <span>
              {usableGamesCount} of {totalGamesCount} games usable
            </span>
          </span>
        </span>
      </button>
    </li>
  )
})

