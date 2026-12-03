export function getFilterDropdownChipLabel(
  filterName: string,
  selectedValue: string | null,
): string {
  return selectedValue === null
    ? filterName
    : `${filterName}: ${selectedValue}`
}