import type { ButtonHTMLAttributes, MouseEvent } from 'react'
import { Icon } from './Icon'
import { getIconButtonClasses } from './iconButtonClasses'
import type { IconButtonSize } from './iconButtonClasses'
import type { IconName } from './iconPaths'

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'disabled' | 'aria-label' | 'children'
> {
  icon: IconName
  label: string
  disabled?: boolean
  size?: IconButtonSize
}

export function IconButton({
  icon,
  label,
  disabled = false,
  size = 'default',
  title,
  onClick,
  className,
  ...rest
}: IconButtonProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (disabled) {
      event.preventDefault()
      return
    }
    onClick?.(event)
  }

  const baseClasses = getIconButtonClasses(disabled, size)
  const combinedClassName = className
    ? `${baseClasses} ${className}`
    : baseClasses

  return (
    <button
      {...rest}
      type="button"
      aria-label={label}
      aria-disabled={disabled ? 'true' : undefined}
      title={title ?? label}
      onClick={handleClick}
      className={combinedClassName}
    >
      <Icon name={icon} size={size === 'compact' ? 18 : 24} />
    </button>
  )
}
