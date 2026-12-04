import { useId } from 'react'
import { getConnectedSegmentClasses } from './connectedButtonGroupClasses'
import type {
  ConnectedButtonGroupSize,
  SegmentAccent,
  SegmentPosition,
} from './connectedButtonGroupClasses'

export interface ConnectedButtonOption<T extends string | number> {
  value: T
  label: string
  accent?: SegmentAccent
  disabled?: boolean
}

export interface ConnectedButtonGroupProps<T extends string | number> {
  name: string
  ariaLabel?: string
  ariaLabelledBy?: string
  options: readonly ConnectedButtonOption<T>[]
  value: T | null
  onChange: (value: T) => void
  size?: ConnectedButtonGroupSize
  className?: string
}

function getSegmentPosition(index: number, count: number): SegmentPosition {
  if (count <= 1) {
    return 'single'
  }
  if (index === 0) {
    return 'leading'
  }
  if (index === count - 1) {
    return 'trailing'
  }
  return 'middle'
}

export function ConnectedButtonGroup<T extends string | number>({
  name,
  ariaLabel,
  ariaLabelledBy,
  options,
  value,
  onChange,
  size = 'default',
  className,
}: ConnectedButtonGroupProps<T>) {
  const baseId = useId()
  const baseGroupClasses =
    size === 'small'
      ? 'inline-flex flex-wrap items-center gap-0.5'
      : 'inline-flex flex-wrap items-center gap-0.5 py-1'
  const groupClasses = className
    ? `${baseGroupClasses} ${className}`
    : baseGroupClasses

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={groupClasses}
    >
      {options.map((option, index) => {
        const isSelected = value === option.value
        const isDisabled = option.disabled === true
        const inputId = `${baseId}-${index}`
        const position = getSegmentPosition(index, options.length)

        return (
          <div key={String(option.value)} className="relative inline-flex">
            <input
              id={inputId}
              type="radio"
              name={name}
              value={String(option.value)}
              checked={isSelected}
              aria-disabled={isDisabled ? 'true' : undefined}
              onChange={() => {
                if (!isDisabled) {
                  onChange(option.value)
                }
              }}
              onClick={(event) => {
                if (isDisabled) {
                  event.preventDefault()
                }
              }}
              className="peer sr-only"
            />
            <label
              htmlFor={inputId}
              className={getConnectedSegmentClasses({
                position,
                selected: isSelected,
                size,
                accent: option.accent,
                disabled: isDisabled,
              })}
            >
              {option.label}
            </label>
          </div>
        )
      })}
    </div>
  )
}
