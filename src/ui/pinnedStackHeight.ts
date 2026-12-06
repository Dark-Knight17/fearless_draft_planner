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
