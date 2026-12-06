import type { Team } from '../engine/types'

export type TeamMarkerSize = 'default' | 'compact'

export interface TeamMarkerProps {
  team: Team
  size?: TeamMarkerSize
  label?: string
  className?: string
}

const BASE_TEAM_MARKER_CLASSES =
  'inline-flex shrink-0 items-center justify-center rounded-full text-label-small select-none'

const SIZE_CLASSES: Record<TeamMarkerSize, string> = {
  default: 'h-5 w-5',
  compact: 'h-4 w-4 medium:h-5 medium:w-5',
}

const TEAM_COLOR_CLASSES: Record<Team, string> = {
  team1: 'bg-team1 text-on-team1',
  team2: 'bg-team2 text-on-team2',
}

export function TeamMarker({
  team,
  size = 'default',
  label,
  className,
}: TeamMarkerProps) {
  const accessibilityProps =
    label !== undefined
      ? { role: 'img' as const, 'aria-label': label }
      : { 'aria-hidden': true as const }

  const baseClasses = `${BASE_TEAM_MARKER_CLASSES} ${SIZE_CLASSES[size]} ${TEAM_COLOR_CLASSES[team]}`
  const combinedClassName = className
    ? `${baseClasses} ${className}`
    : baseClasses

  return (
    <span className={combinedClassName} {...accessibilityProps}>
      {team === 'team1' ? '1' : '2'}
    </span>
  )
}
