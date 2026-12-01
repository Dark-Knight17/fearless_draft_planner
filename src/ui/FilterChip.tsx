import { useId } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icon'

export interface FilterChipProps {
  selected: boolean
  onClick: () => void
  children: ReactNode
  className?: string
}

const BASE_FILTER_CHIP_CLASSES =
  'relative inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-small text-label-large whitespace-nowrap state-layer focus-ring before:absolute before:-inset-y-2 before:inset-x-0 before:content-[""]'

export function FilterChip({
  selected,
  onClick,
  children,
  className,
}: FilterChipProps) {
  const stateClasses = selected
    ? 'gap-2 border border-secondary-container bg-secondary-container pl-2 pr-4 text-on-secondary-container'
    : 'border border-outline-variant bg-surface/0 px-4 text-on-surface-variant'

  const combinedClassName = className
    ? `${BASE_FILTER_CHIP_CLASSES} ${stateClasses} ${className}`
    : `${BASE_FILTER_CHIP_CLASSES} ${stateClasses}`

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={combinedClassName}
    >
      {selected && <Icon name="check" size={18} className="shrink-0" />}
      {children}
    </button>
  )
}

export interface FilterChipGroupProps {
  label: string
  children: ReactNode
  className?: string
}

export function FilterChipGroup({
  label,
  children,
  className,
}: FilterChipGroupProps) {
  const labelId = useId()
  const containerClasses = className
    ? `flex flex-wrap items-center gap-2 ${className}`
    : 'flex flex-wrap items-center gap-2'

  return (
    <div className={containerClasses}>
      <span
        id={labelId}
        className="w-12 shrink-0 text-label-medium text-on-surface-variant"
      >
        {label}
      </span>
      <div
        role="group"
        aria-labelledby={labelId}
        className="flex flex-wrap items-center gap-2"
      >
        {children}
      </div>
    </div>
  )
}
