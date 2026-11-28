export type SegmentPosition = 'single' | 'leading' | 'middle' | 'trailing'
export type SegmentAccent = 'team1' | 'team2'

export interface ConnectedSegmentClassOptions {
  position: SegmentPosition
  selected: boolean
  accent?: SegmentAccent
  disabled?: boolean
}

const BASE_SEGMENT_CLASSES =
  'relative inline-flex h-10 shrink-0 items-center justify-center px-4 text-label-large whitespace-nowrap peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--md-focus-ring-color,currentColor)] before:absolute before:-inset-y-1 before:inset-x-0 before:content-[""]'

function getShapeClasses(position: SegmentPosition, selected: boolean): string {
  if (selected || position === 'single') {
    return 'rounded-full'
  }
  if (position === 'leading') {
    return 'rounded-l-full rounded-r-small'
  }
  if (position === 'trailing') {
    return 'rounded-l-small rounded-r-full'
  }
  return 'rounded-small'
}

function getColourClasses(
  selected: boolean,
  accent: SegmentAccent | undefined,
  disabled: boolean,
): string {
  if (disabled) {
    if (selected) {
      return 'cursor-not-allowed border border-transparent bg-on-surface/12 text-on-surface/38'
    }
    return 'cursor-not-allowed border border-on-surface/12 bg-transparent text-on-surface/38'
  }

  if (selected) {
    if (accent === 'team1') {
      return 'state-layer cursor-pointer border border-transparent bg-team1-container text-on-team1-container'
    }
    if (accent === 'team2') {
      return 'state-layer cursor-pointer border border-transparent bg-team2-container text-on-team2-container'
    }
    return 'state-layer cursor-pointer border border-transparent bg-secondary-container text-on-secondary-container'
  }

  return 'state-layer cursor-pointer border border-outline bg-transparent text-on-surface-variant'
}

export function getConnectedSegmentClasses({
  position,
  selected,
  accent,
  disabled = false,
}: ConnectedSegmentClassOptions): string {
  const shapeClasses = getShapeClasses(position, selected)
  const colourClasses = getColourClasses(selected, accent, disabled)
  return `${BASE_SEGMENT_CLASSES} ${shapeClasses} ${colourClasses}`
}
