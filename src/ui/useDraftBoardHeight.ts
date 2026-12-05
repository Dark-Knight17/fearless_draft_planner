import { useLayoutEffect } from 'react'
import type { RefObject } from 'react'
import { publishedBoardHeight } from './draftBoardHeight'

const DRAFT_BOARD_HEIGHT_PROPERTY = '--draft-board-height'

export function useDraftBoardHeight<T extends HTMLElement>(
  boardRef: RefObject<T | null>,
): void {
  useLayoutEffect(() => {
    const root = document.documentElement
    const board = boardRef.current

    function resetBoardHeight() {
      root.style.setProperty(DRAFT_BOARD_HEIGHT_PROPERTY, '0px')
    }

    if (board === null) {
      resetBoardHeight()
      return resetBoardHeight
    }

    const observedBoard = board

    function updateBoardHeight() {
      const style = window.getComputedStyle(observedBoard)
      const isHidden =
        observedBoard.hidden ||
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.visibility === 'collapse' ||
        observedBoard.getClientRects().length === 0
      const height = isHidden
        ? 0
        : observedBoard.getBoundingClientRect().height
      const publishedHeight = publishedBoardHeight(style.position, height)

      root.style.setProperty(
        DRAFT_BOARD_HEIGHT_PROPERTY,
        `${publishedHeight}px`,
      )
    }

    updateBoardHeight()

    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(updateBoardHeight)
        : null
    observer?.observe(observedBoard)
    window.addEventListener('resize', updateBoardHeight)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', updateBoardHeight)
      resetBoardHeight()
    }
  }, [boardRef])
}