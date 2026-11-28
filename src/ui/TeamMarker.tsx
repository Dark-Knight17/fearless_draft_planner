import type { Team } from '../engine/types'

export interface TeamMarkerProps {
  team: Team
  label?: string
  className?: string
}

const BASE_TEAM_MARKER_CLASSES =
  'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-label-small select-none'

const TEAM_COLOR_CLASSES: Record<Team, string> = {
  team1: 'bg-team1 text-on-team1',
  team2: 'bg-team2 text-on-team2',
}

export function TeamMarker({ team, label, className }: TeamMarkerProps) {
  const accessibilityProps =
    label !== undefined
      ? { role: 'img' as const, 'aria-label': label }
      : { 'aria-hidden': true as const }

  const baseClasses = `${BASE_TEAM_MARKER_CLASSES} ${TEAM_COLOR_CLASSES[team]}`
  const combinedClassName = className
    ? `${baseClasses} ${className}`
    : baseClasses

  return (
    <span className={combinedClassName} {...accessibilityProps}>
      {team === 'team1' ? '1' : '2'}
    </span>
  )
}
