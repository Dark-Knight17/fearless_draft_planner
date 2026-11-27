import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from 'react'
import { getButtonClasses } from './buttonClasses'
import type { ButtonVariant } from './buttonClasses'

export interface ButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'disabled'
> {
  variant: ButtonVariant
  leadingIcon?: ReactNode
  disabled?: boolean
}

export function Button({
  variant,
  leadingIcon,
  disabled = false,
  type = 'button',
  onClick,
  className,
  children,
  ...rest
}: ButtonProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (disabled) {
      event.preventDefault()
      return
    }
    onClick?.(event)
  }

  const baseClasses = getButtonClasses(variant, disabled)
  const combinedClassName = className
    ? `${baseClasses} ${className}`
    : baseClasses

  return (
    <button
      {...rest}
      type={type}
      aria-disabled={disabled ? 'true' : undefined}
      onClick={handleClick}
      className={combinedClassName}
    >
      {leadingIcon !== undefined && (
        <span
          aria-hidden="true"
          className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center [&>svg]:h-[18px] [&>svg]:w-[18px]"
        >
          {leadingIcon}
        </span>
      )}
      {children}
    </button>
  )
}
