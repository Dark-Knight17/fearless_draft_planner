export interface PinnedElementMeasurement {
  position: string
  height: number
}

export interface PublishedPinnedHeights {
  stackHeight: number
  toolbarHeight: number
}

export function publishedPinnedStackHeight(
  position: string,
  height: number,
): number {
  return position === 'sticky' && height > 0 ? Math.ceil(height) : 0
}

export const MIN_PINNED_GRID_HEIGHT_PX = 280
export const PIN_THRESHOLD_ROUND_STEP_PX = 20
export const SHORT_VIEWPORT_ESCAPE_MAX_HEIGHT_PX = 599
export const MIN_PIN_VIEWPORT_HEIGHT_PX =
  SHORT_VIEWPORT_ESCAPE_MAX_HEIGHT_PX + 1

export function computePinThresholdPx(
  maxStackHeightPx: number,
  minGridHeightPx: number = MIN_PINNED_GRID_HEIGHT_PX,
  minViewportHeightPx: number = MIN_PIN_VIEWPORT_HEIGHT_PX,
): number {
  const rawThreshold = maxStackHeightPx + minGridHeightPx
  const rounded =
    Math.ceil(rawThreshold / PIN_THRESHOLD_ROUND_STEP_PX) *
    PIN_THRESHOLD_ROUND_STEP_PX
  return Math.max(minViewportHeightPx, rounded)
}

export function publishedPinnedHeights(
  stack: PinnedElementMeasurement,
  toolbar?: PinnedElementMeasurement,
): PublishedPinnedHeights {
  return {
    stackHeight: publishedPinnedStackHeight(stack.position, stack.height),
    toolbarHeight:
      toolbar === undefined
        ? 0
        : publishedPinnedStackHeight(toolbar.position, toolbar.height),
  }
}
