import { useEffect, useState } from 'react'
import type { ReactNode, Ref } from 'react'
import { PINNED_DRAFT_STACK_TRANSITION_CLASS } from './viewTransition'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const FADE_DURATION_MS = 150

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
  const isCollapsed = collapsed && compactStrip !== undefined
  const [settledCollapsed, setSettledCollapsed] = useState(isCollapsed)

  const reducedMotion = prefersReducedMotion()
  const boardHidden = isCollapsed && (reducedMotion || settledCollapsed)
  const stripHidden = !isCollapsed && (reducedMotion || !settledCollapsed)

  useEffect(() => {
    if (settledCollapsed === isCollapsed) {
      return
    }

    const delayMs = prefersReducedMotion() ? 0 : FADE_DURATION_MS
    const timer = window.setTimeout(() => {
      setSettledCollapsed(isCollapsed)
    }, delayMs)

    return () => {
      window.clearTimeout(timer)
    }
  }, [isCollapsed, settledCollapsed])

  return (
    <div
      ref={ref}
      className={`${PINNED_DRAFT_STACK_TRANSITION_CLASS} sticky top-[var(--draft-tab-row-height)] z-20 isolate -mx-4 min-w-0 border-b border-outline-variant bg-surface px-4 medium:-mx-6 medium:px-6 medium:py-2 pin:border-b-0 short:static short:top-auto short:z-auto ${
        isCollapsed ? 'py-0.5' : 'py-2'
      }`}
    >
      <div className="pinned-stack-viewport relative min-w-0 overflow-hidden medium:overflow-visible">
        {compactStrip !== undefined && (
          <div
            inert={stripHidden}
            className={`pinned-stack-strip z-10 min-w-0 transition-opacity duration-[var(--duration-short3)] ease-standard medium:hidden ${
              isCollapsed
                ? 'relative opacity-100'
                : 'pointer-events-none absolute inset-x-0 top-0 opacity-0'
            } ${stripHidden ? 'invisible' : 'visible'}`}
          >
            {compactStrip}
          </div>
        )}

        <div
          id={boardId}
          inert={boardHidden}
          className={`pinned-stack-board z-0 min-w-0 transition-opacity duration-[var(--duration-short3)] ease-standard medium:static medium:visible medium:pointer-events-auto medium:opacity-100 ${
            isCollapsed
              ? 'pointer-events-none absolute inset-x-0 top-0 opacity-0'
              : 'relative opacity-100'
          } ${boardHidden ? 'invisible' : 'visible'}`}
        >
          {board}
        </div>
      </div>
    </div>
  )
}
