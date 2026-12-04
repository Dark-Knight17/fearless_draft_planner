import type { ButtonHTMLAttributes, MouseEvent } from 'react'
import { Icon } from './Icon'
import { getIconButtonClasses } from './iconButtonClasses'
import type { IconButtonSize } from './iconButtonClasses'
import type { IconName } from './iconPaths'
import { runButtonClick } from './buttonClick'

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'disabled' | 'aria-label' | 'children' | 'onClick'
> {
  icon: IconName
  label: string
  disabled?: boolean
  size?: IconButtonSize
  onClick?: () => void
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
    runButtonClick(event, disabled, onClick)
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
