export type SegmentPosition = 'single' | 'leading' | 'middle' | 'trailing'
export type SegmentAccent = 'team1' | 'team2'
export type ConnectedButtonGroupSize = 'default' | 'small'

export interface ConnectedSegmentClassOptions {
  position: SegmentPosition
  selected: boolean
  size?: ConnectedButtonGroupSize
  accent?: SegmentAccent
  disabled?: boolean
}

const BASE_SEGMENT_CLASSES =
  'relative inline-flex shrink-0 items-center justify-center whitespace-nowrap peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-secondary before:absolute before:-inset-y-1 before:inset-x-0 before:content-[""]'

function getSizeClasses(size: ConnectedButtonGroupSize): string {
  return size === 'small'
    ? 'h-8 px-3 text-label-small'
    : 'h-10 px-4 text-label-large'
}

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
      return 'cursor-not-allowed border border-on-surface/12 bg-on-surface/12 text-on-surface/38'
    }
    return 'cursor-not-allowed border border-on-surface/12 bg-surface/0 text-on-surface/38'
  }

  if (selected) {
    if (accent === 'team1') {
      return 'state-layer cursor-pointer border border-team1-container bg-team1-container text-on-team1-container'
    }
    if (accent === 'team2') {
      return 'state-layer cursor-pointer border border-team2-container bg-team2-container text-on-team2-container'
    }
    return 'state-layer cursor-pointer border border-secondary-container bg-secondary-container text-on-secondary-container'
  }

  return 'state-layer cursor-pointer border border-outline bg-surface/0 text-on-surface-variant'
}

export function getConnectedSegmentClasses({
  position,
  selected,
  size = 'default',
  accent,
  disabled = false,
}: ConnectedSegmentClassOptions): string {
  const sizeClasses = getSizeClasses(size)
  const shapeClasses = getShapeClasses(position, selected)
  const colourClasses = getColourClasses(selected, accent, disabled)
  return `${BASE_SEGMENT_CLASSES} ${sizeClasses} ${shapeClasses} ${colourClasses}`
}
