import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react'
import { getButtonClasses } from './buttonClasses'
import type { ButtonAccent, ButtonVariant } from './buttonClasses'
import { runButtonClick } from './buttonClick'

export interface ButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'disabled' | 'onClick'
> {
  variant: ButtonVariant
  accent?: ButtonAccent
  leadingIcon?: ReactNode
  disabled?: boolean
  onClick?: () => void
  ref?: Ref<HTMLButtonElement>
}

export function Button({
  variant,
  accent,
  leadingIcon,
  disabled = false,
  type = 'button',
  onClick,
  className,
  children,
  ref,
  ...rest
}: ButtonProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    runButtonClick(event, disabled, onClick)
  }

  const baseClasses = getButtonClasses(variant, disabled, accent)
  const combinedClassName = className
    ? `${baseClasses} ${className}`
    : baseClasses

  return (
    <button
      {...rest}
      ref={ref}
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
