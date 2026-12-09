import { Icon } from './Icon'
import { getSeriesListItemClasses } from './seriesListItemClasses'

export interface SeriesListItemProps {
  dateLabel: string
  eventLabel: string
  stageLabel: string
  teamsLabel: string
  usableGamesCount: number
  totalGamesCount: number
  hasMissingData: boolean
  onOpen: (triggerElement: HTMLElement | null) => void
}

export function SeriesListItem({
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
        onClick={(event) => onOpen(event.currentTarget)}
        className={getSeriesListItemClasses()}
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
}
