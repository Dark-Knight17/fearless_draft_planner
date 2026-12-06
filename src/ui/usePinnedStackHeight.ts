import { useLayoutEffect } from 'react'
import type { RefObject } from 'react'
import { publishedPinnedStackHeight } from './pinnedStackHeight'

const PINNED_STACK_HEIGHT_PROPERTY = '--pinned-stack-height'

export function usePinnedStackHeight<T extends HTMLElement>(
  stackRef: RefObject<T | null>,
): void {
  useLayoutEffect(() => {
    const root = document.documentElement
    const stack = stackRef.current

    function resetStackHeight() {
      root.style.setProperty(PINNED_STACK_HEIGHT_PROPERTY, '0px')
    }

    if (stack === null) {
      resetStackHeight()
      return resetStackHeight
    }

    const observedStack = stack

    function updateStackHeight() {
      const style = window.getComputedStyle(observedStack)
      const isHidden =
        observedStack.hidden ||
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.visibility === 'collapse' ||
        observedStack.getClientRects().length === 0
      const height = isHidden
        ? 0
        : observedStack.getBoundingClientRect().height
      const publishedHeight = publishedPinnedStackHeight(style.position, height)

      root.style.setProperty(
        PINNED_STACK_HEIGHT_PROPERTY,
        `${publishedHeight}px`,
      )
    }

    updateStackHeight()

    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(updateStackHeight)
        : null
    observer?.observe(observedStack)
    window.addEventListener('resize', updateStackHeight)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', updateStackHeight)
      resetStackHeight()
    }
  }, [stackRef])
}
