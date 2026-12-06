import { useLayoutEffect } from 'react'
import type { RefObject } from 'react'
import { publishedPinnedHeights } from './pinnedStackHeight'
import type { PinnedElementMeasurement } from './pinnedStackHeight'

const PINNED_STACK_HEIGHT_PROPERTY = '--pinned-stack-height'
const PINNED_TOOLBAR_HEIGHT_PROPERTY = '--pinned-toolbar-height'

function measureElement(element: HTMLElement | null): PinnedElementMeasurement {
  if (element === null) {
    return { position: 'static', height: 0 }
  }

  const style = window.getComputedStyle(element)
  const isHidden =
    element.hidden ||
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    style.visibility === 'collapse' ||
    element.getClientRects().length === 0

  return {
    position: style.position,
    height: isHidden ? 0 : element.getBoundingClientRect().height,
  }
}

export function usePinnedStackHeight<
  S extends HTMLElement,
  T extends HTMLElement = HTMLElement,
>(stackRef: RefObject<S | null>, toolbarRef?: RefObject<T | null>): void {
  useLayoutEffect(() => {
    const root = document.documentElement
    const stack = stackRef.current
    const toolbar = toolbarRef?.current ?? null

    function resetHeights() {
      root.style.setProperty(PINNED_STACK_HEIGHT_PROPERTY, '0px')
      root.style.setProperty(PINNED_TOOLBAR_HEIGHT_PROPERTY, '0px')
    }

    if (stack === null && toolbar === null) {
      resetHeights()
      return resetHeights
    }

    function updateHeights() {
      const { stackHeight, toolbarHeight } = publishedPinnedHeights(
        measureElement(stack),
        toolbar === null ? undefined : measureElement(toolbar),
      )

      root.style.setProperty(PINNED_STACK_HEIGHT_PROPERTY, `${stackHeight}px`)
      root.style.setProperty(
        PINNED_TOOLBAR_HEIGHT_PROPERTY,
        `${toolbarHeight}px`,
      )
    }

    updateHeights()

    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(updateHeights)
        : null
    if (stack !== null) {
      observer?.observe(stack)
    }
    if (toolbar !== null) {
      observer?.observe(toolbar)
    }
    window.addEventListener('resize', updateHeights)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', updateHeights)
      resetHeights()
    }
  }, [stackRef, toolbarRef])
}
