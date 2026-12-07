import { Icon } from './Icon'
import { getFilterDropdownChipLabel } from './filterDropdownChipLabel'

export interface FilterDropdownChipOption {
  value: string
  label: string
}

export interface FilterDropdownChipProps {
  label: string
  value: string
  options: readonly FilterDropdownChipOption[]
  onChange: (value: string) => void
  compact?: boolean
}

export function FilterDropdownChip({
  label,
  value,
  options,
  onChange,
  compact = false,
}: FilterDropdownChipProps) {
  const selectedOption = options.find((option) => option.value === value)
  const selectedLabel = value === 'all' ? null : (selectedOption?.label ?? null)
  const faceLabel = getFilterDropdownChipLabel(label, selectedLabel)
  const isSelected = selectedLabel !== null
  const selectedFaceTypeClass = isSelected ? 'max-medium:text-label-medium' : ''
  const compactFaceSpacingClass = compact
    ? 'max-medium:gap-0.5 max-medium:px-1.5'
    : ''

  return (
    <label className="relative inline-flex min-h-12 shrink-0 items-center">
      <select
        className="peer absolute inset-0 h-full min-h-12 w-full cursor-pointer appearance-none opacity-0"
        aria-label={
          selectedLabel === null
            ? `${label} filter`
            : `${selectedLabel}, ${label} filter`
        }
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            className="bg-surface-container-high text-on-surface"
          >
            {option.label}
          </option>
        ))}
      </select>

      <span
        aria-hidden="true"
        className={`pointer-events-none inline-flex h-8 items-center gap-2 rounded-small px-2 text-label-large whitespace-nowrap state-layer peer-hover:after:opacity-[var(--state-hover-opacity)] peer-focus-visible:after:opacity-[var(--state-focus-opacity)] peer-active:after:opacity-[var(--state-pressed-opacity)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-secondary ${selectedFaceTypeClass} ${compactFaceSpacingClass} ${
          isSelected
            ? 'bg-secondary-container text-on-secondary-container'
            : 'border border-outline-variant bg-surface/0 text-on-surface-variant'
        }`}
      >
        <span>{faceLabel}</span>
        <Icon name="expand_more" size={18} className="shrink-0" />
      </span>
    </label>
  )
}