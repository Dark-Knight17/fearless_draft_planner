import { useId, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { getConnectedSegmentClasses } from './connectedButtonGroupClasses'
import type {
  ConnectedButtonGroupSize,
  SegmentAccent,
  SegmentPosition,
} from './connectedButtonGroupClasses'

export type ConnectedButtonGroupMode = 'radiogroup' | 'tabs'

export interface ConnectedButtonOption<T extends string | number> {
  value: T
  label: string
  accent?: SegmentAccent
  disabled?: boolean
  id?: string
  controlsId?: string
}

export interface ConnectedButtonGroupProps<T extends string | number> {
  name: string
  mode?: ConnectedButtonGroupMode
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
  mode = 'radiogroup',
  ariaLabel,
  ariaLabelledBy,
  options,
  value,
  onChange,
  size = 'default',
  className,
}: ConnectedButtonGroupProps<T>) {
  const baseId = useId()
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const baseGroupClasses =
    size === 'small'
      ? 'inline-flex flex-wrap items-center gap-0.5'
      : 'inline-flex flex-wrap items-center gap-0.5 py-1'
  const groupClasses = className
    ? `${baseGroupClasses} ${className}`
    : baseGroupClasses

  function findNextEnabledIndex(startIndex: number, step: 1 | -1): number {
    const count = options.length
    for (let offset = 1; offset <= count; offset += 1) {
      const candidate = (startIndex + offset * step + count) % count
      if (options[candidate]?.disabled !== true) {
        return candidate
      }
    }
    return startIndex
  }

  function focusAndSelectTab(index: number) {
    const option = options[index]
    if (option === undefined || option.disabled === true) {
      return
    }
    onChange(option.value)
    tabRefs.current[index]?.focus()
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      focusAndSelectTab(findNextEnabledIndex(currentIndex, 1))
      return
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      focusAndSelectTab(findNextEnabledIndex(currentIndex, -1))
      return
    }
    if (event.key === 'Home') {
      event.preventDefault()
      const firstEnabled = options.findIndex((option) => option.disabled !== true)
      if (firstEnabled !== -1) {
        focusAndSelectTab(firstEnabled)
      }
      return
    }
    if (event.key === 'End') {
      event.preventDefault()
      for (let index = options.length - 1; index >= 0; index -= 1) {
        if (options[index]?.disabled !== true) {
          focusAndSelectTab(index)
          return
        }
      }
    }
  }

  if (mode === 'tabs') {
    const hasSelected = options.some((option) => option.value === value)
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        className={groupClasses}
      >
        {options.map((option, index) => {
          const isSelected = value === option.value
          const isDisabled = option.disabled === true
          const position = getSegmentPosition(index, options.length)
          const tabId = option.id ?? `${baseId}-tab-${index}`
          const tabIndex = isSelected || (!hasSelected && index === 0) ? 0 : -1

          return (
            <button
              key={String(option.value)}
              ref={(element) => {
                tabRefs.current[index] = element
              }}
              id={tabId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={option.controlsId}
              aria-disabled={isDisabled ? 'true' : undefined}
              tabIndex={tabIndex}
              onClick={() => {
                if (!isDisabled) {
                  onChange(option.value)
                }
              }}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={`${getConnectedSegmentClasses({
                position,
                selected: isSelected,
                size,
                accent: option.accent,
                disabled: isDisabled,
              })} focus-ring`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    )
  }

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
