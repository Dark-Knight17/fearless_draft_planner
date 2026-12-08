import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode, Ref } from 'react'
import { PINNED_DRAFT_STACK_TRANSITION_CLASS } from './viewTransition'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const TRANSITION_FALLBACK_MS = 350

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  )
}

export interface PinnedDraftStackProps {
  ref?: Ref<HTMLDivElement>
  board: ReactNode
  boardId?: string
  compactStrip?: ReactNode
  collapsed?: boolean
}

export function PinnedDraftStack({
  ref,
  board,
  boardId,
  compactStrip,
  collapsed = false,
}: PinnedDraftStackProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const prevCollapsedRef = useRef(collapsed)
  const [settledCollapsed, setSettledCollapsed] = useState(collapsed)

  const reducedMotion = prefersReducedMotion()
  const boardHidden = collapsed && (reducedMotion || settledCollapsed)
  const stripHidden = !collapsed && (reducedMotion || !settledCollapsed)

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const strip = stripRef.current
    const boardEl = boardRef.current

    if (viewport === null || boardEl === null) {
      return
    }

    if (prevCollapsedRef.current === collapsed) {
      if (collapsed && strip !== null) {
        viewport.style.height = `${strip.offsetHeight}px`
      } else {
        viewport.style.height = ''
      }
      return
    }

    prevCollapsedRef.current = collapsed

    const targetHeight =
      collapsed && strip !== null ? strip.offsetHeight : boardEl.offsetHeight

    if (prefersReducedMotion()) {
      viewport.style.transition = 'none'
      viewport.style.height = collapsed ? `${targetHeight}px` : ''
      void viewport.offsetHeight
      viewport.style.transition = ''
      const syncTimer = window.setTimeout(() => {
        setSettledCollapsed(collapsed)
      }, 0)
      return () => {
        window.clearTimeout(syncTimer)
      }
    }

    const startHeight = viewport.getBoundingClientRect().height

    viewport.style.transition = 'none'
    viewport.style.height = `${startHeight}px`
    void viewport.offsetHeight
    viewport.style.transition = ''
    viewport.style.height = `${targetHeight}px`

    let finished = false
    const fadingEl = collapsed ? boardEl : strip

    function finish() {
      if (finished) {
        return
      }
      finished = true
      window.clearTimeout(fallbackTimer)
      viewport?.removeEventListener('transitionend', handleViewportEnd)
      fadingEl?.removeEventListener('transitionend', handleFadeEnd)
      if (!collapsed && viewport !== null) {
        viewport.style.height = ''
      }
      setSettledCollapsed(collapsed)
    }

    function handleViewportEnd(event: TransitionEvent) {
      if (event.target === viewport && event.propertyName === 'height') {
        finish()
      }
    }

    function handleFadeEnd(event: TransitionEvent) {
      if (event.target === fadingEl && event.propertyName === 'opacity') {
        finish()
      }
    }

    viewport.addEventListener('transitionend', handleViewportEnd)
    fadingEl?.addEventListener('transitionend', handleFadeEnd)
    const fallbackTimer = window.setTimeout(finish, TRANSITION_FALLBACK_MS)

    return () => {
      finished = true
      window.clearTimeout(fallbackTimer)
      viewport.removeEventListener('transitionend', handleViewportEnd)
      fadingEl?.removeEventListener('transitionend', handleFadeEnd)
    }
  }, [collapsed])

  return (
    <div
      ref={ref}
      className={`${PINNED_DRAFT_STACK_TRANSITION_CLASS} sticky top-[var(--draft-tab-row-height)] z-20 isolate -mx-4 min-w-0 border-b border-outline-variant bg-surface px-4 transition-[padding] duration-[var(--duration-medium2)] ease-standard medium:-mx-6 medium:px-6 medium:py-2 pin:border-b-0 short:static short:top-auto short:z-auto ${
        collapsed ? 'py-0.5' : 'py-2'
      }`}
    >
      <div
        ref={viewportRef}
        className="pinned-stack-viewport relative min-w-0 overflow-hidden medium:overflow-visible"
      >
        {compactStrip !== undefined && (
          <div
            ref={stripRef}
            inert={stripHidden}
            className={`pinned-stack-strip absolute inset-x-0 top-0 z-10 min-w-0 transition-opacity duration-[var(--duration-medium2)] ease-standard medium:hidden ${
              collapsed ? 'opacity-100' : 'pointer-events-none opacity-0'
            } ${stripHidden ? 'invisible' : 'visible'}`}
          >
            {compactStrip}
          </div>
        )}

        <div
          ref={boardRef}
          id={boardId}
          inert={boardHidden}
          className={`pinned-stack-board min-w-0 transition-opacity duration-[var(--duration-medium2)] ease-standard medium:visible medium:pointer-events-auto medium:opacity-100 ${
            collapsed ? 'pointer-events-none opacity-0' : 'opacity-100'
          } ${boardHidden ? 'invisible' : 'visible'}`}
        >
          {board}
        </div>
      </div>
    </div>
  )
}
