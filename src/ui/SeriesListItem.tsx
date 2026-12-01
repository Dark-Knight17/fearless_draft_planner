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
  isSelected: boolean
  onSelect: () => void
}

export function SeriesListItem({
  dateLabel,
  eventLabel,
  stageLabel,
  teamsLabel,
  usableGamesCount,
  totalGamesCount,
  hasMissingData,
  isSelected,
  onSelect,
}: SeriesListItemProps) {
  const overlineColor = isSelected
    ? 'text-on-secondary-container'
    : 'text-on-surface-variant'
  const supportingColor = isSelected
    ? 'text-on-secondary-container'
    : 'text-on-surface-variant'

  return (
    <li>
      <button
        type="button"
        aria-pressed={isSelected}
        onClick={onSelect}
        className={getSeriesListItemClasses(isSelected)}
      >
        {isSelected && (
          <Icon name="check" size={18} className="mt-1 shrink-0" />
        )}
        <span className="min-w-0 flex-1 space-y-0.5">
          <span className={`block truncate text-label-small ${overlineColor}`}>
            {dateLabel} · {eventLabel} · {stageLabel}
          </span>
          <span
            title={teamsLabel}
            className="block truncate text-body-large text-current"
          >
            {teamsLabel}
          </span>
          <span
            className={`flex items-center gap-1.5 text-body-medium ${supportingColor}`}
          >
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
