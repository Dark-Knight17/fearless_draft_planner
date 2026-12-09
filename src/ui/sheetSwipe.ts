export const SHEET_DRAG_START_THRESHOLD_PX = 8
export const SHEET_DISMISS_DISTANCE_RATIO = 0.3
export const SHEET_DISMISS_VELOCITY_PX_PER_MS = 0.5

export interface SheetPointerSample {
  readonly y: number
  readonly timeMs: number
}

export interface SheetReleaseInput {
  readonly distancePx: number
  readonly velocityPxPerMs: number
  readonly sheetHeightPx: number
}

export type SheetReleaseDecision = 'dismiss' | 'snap-back'

export function shouldStartSheetDrag(deltaY: number): boolean {
  return deltaY > SHEET_DRAG_START_THRESHOLD_PX
}

export function clampSheetDragOffset(deltaY: number): number {
  return deltaY > 0 ? deltaY : 0
}

export function computeSwipeVelocityPxPerMs(
  samples: readonly SheetPointerSample[],
): number {
  if (samples.length < 2) {
    return 0
  }

  const latest = samples[samples.length - 1]
  const earliest = samples[0]
  if (latest === undefined || earliest === undefined) {
    return 0
  }

  const dt = latest.timeMs - earliest.timeMs
  if (dt <= 0) {
    return 0
  }

  return (latest.y - earliest.y) / dt
}

export function decideSheetRelease({
  distancePx,
  velocityPxPerMs,
  sheetHeightPx,
}: SheetReleaseInput): SheetReleaseDecision {
  if (distancePx <= 0 || sheetHeightPx <= 0) {
    return 'snap-back'
  }

  if (distancePx > sheetHeightPx * SHEET_DISMISS_DISTANCE_RATIO) {
    return 'dismiss'
  }

  if (velocityPxPerMs > SHEET_DISMISS_VELOCITY_PX_PER_MS) {
    return 'dismiss'
  }

  return 'snap-back'
}
