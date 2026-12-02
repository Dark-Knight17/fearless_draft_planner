const BASE_SERIES_LIST_ITEM_CLASSES =
  'state-layer focus-ring flex min-h-[88px] min-w-0 w-full cursor-pointer items-start gap-3 rounded-medium px-4 py-3 text-left'

export function getSeriesListItemClasses(isSelected: boolean): string {
  const stateClasses = isSelected
    ? 'bg-secondary-container text-on-secondary-container'
    : 'bg-surface text-on-surface'

  return `${BASE_SERIES_LIST_ITEM_CLASSES} ${stateClasses}`
}
