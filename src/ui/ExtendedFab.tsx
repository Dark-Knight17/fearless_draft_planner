import { useId } from 'react'
import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from 'react'
import { runButtonClick } from './buttonClick'

export interface ExtendedFabProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'disabled' | 'onClick'
> {
  leadingIcon?: ReactNode
  disabled?: boolean
  disabledReason?: string | null
  onDisabledClick?: (reason: string) => void
  viewTransitionName?: string
  onClick?: () => void
}

export function ExtendedFab({
  leadingIcon,
  disabled = false,
  disabledReason = null,
  onDisabledClick,
  viewTransitionName,
  type = 'button',
  onClick,
  className,
  children,
  'aria-describedby': ariaDescribedBy,
  ...rest
}: ExtendedFabProps) {
  const reasonId = useId()
  const hasVisibleReason =
    disabled && disabledReason !== null && disabledReason.length > 0

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (!runButtonClick(event, disabled, onClick) && hasVisibleReason) {
      onDisabledClick?.(disabledReason)
    }
  }

  const paddingClass = leadingIcon !== undefined ? 'px-4' : 'px-5'
  const stateClasses = disabled
    ? 'cursor-not-allowed bg-on-surface/12 text-on-surface/38 shadow-level-0'
    : 'state-layer cursor-pointer bg-primary-container text-on-primary-container shadow-level-3'
  const buttonClasses = `inline-flex h-[var(--extended-fab-height)] shrink-0 items-center justify-center gap-3 rounded-large ${paddingClass} text-label-large whitespace-nowrap focus-ring ${stateClasses}`
  const combinedClassName = className
    ? `${buttonClasses} ${className}`
    : buttonClasses

  const describedBy =
    [ariaDescribedBy, hasVisibleReason ? reasonId : undefined]
      .filter(Boolean)
      .join(' ') || undefined

  return (
    <div
      className="fixed right-4 bottom-[var(--extended-fab-bottom-offset)] z-20 !mb-0 flex max-w-[calc(100vw-2rem)] flex-wrap items-center justify-end gap-3"
      style={
        viewTransitionName === undefined ? undefined : { viewTransitionName }
      }
    >
      {hasVisibleReason && (
        <p
          id={reasonId}
          className="rounded-small border border-outline-variant bg-surface-container-high px-2.5 py-1 text-body-small text-on-surface-variant shadow-level-1"
        >
          {disabledReason}
        </p>
      )}

      <button
        {...rest}
        type={type}
        aria-disabled={disabled ? 'true' : undefined}
        aria-describedby={describedBy}
        onClick={handleClick}
        className={combinedClassName}
      >
        {leadingIcon !== undefined && (
          <span
            aria-hidden="true"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center [&>svg]:h-6 [&>svg]:w-6"
          >
            {leadingIcon}
          </span>
        )}
        {children}
      </button>
    </div>
  )
}
