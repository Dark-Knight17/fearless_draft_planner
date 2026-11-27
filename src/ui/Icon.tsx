import { ICON_PATHS } from './iconPaths'
import type { IconName } from './iconPaths'

export interface IconProps {
  name: IconName
  size?: number
  className?: string
  label?: string
}

export function Icon({ name, size = 24, className, label }: IconProps) {
  const definition = ICON_PATHS[name]
  const accessibilityProps =
    label !== undefined
      ? { role: 'img' as const, 'aria-label': label }
      : { 'aria-hidden': true as const }

  return (
    <svg
      viewBox={definition.viewBox}
      width={size}
      height={size}
      fill="currentColor"
      focusable="false"
      className={className}
      {...accessibilityProps}
    >
      <path d={definition.path} />
    </svg>
  )
}
