import type { ReactNode } from 'react'
import { Icon } from './Icon'

export interface FilterChipProps {
  selected: boolean
  onClick: () => void
  children: ReactNode
  ariaLabel?: string
  className?: string
}

const BASE_FILTER_CHIP_CLASSES =
  'relative inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-small text-label-large whitespace-nowrap state-layer focus-ring before:absolute before:top-1/2 before:inset-x-0 before:h-12 before:-translate-y-1/2 before:content-[""]'

export function FilterChip({
  selected,
  onClick,
  children,
  ariaLabel,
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
      aria-label={ariaLabel}
      onClick={onClick}
      className={combinedClassName}
    >
      {selected && <Icon name="check" size={18} className="shrink-0" />}
      {children}
    </button>
  )
}
