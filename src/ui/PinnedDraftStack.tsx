import type { ReactNode, Ref } from 'react'
import { PINNED_DRAFT_STACK_TRANSITION_CLASS } from './viewTransition'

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
  return (
    <div
      ref={ref}
      className={`${PINNED_DRAFT_STACK_TRANSITION_CLASS} sticky top-[var(--draft-tab-row-height)] z-20 isolate -mx-4 min-w-0 border-b border-outline-variant bg-surface px-4 transition-[padding] duration-[var(--duration-medium2)] ease-standard medium:-mx-6 medium:px-6 medium:py-2 pin:border-b-0 short:static short:top-auto short:z-auto ${
        collapsed ? 'py-0.5' : 'py-2'
      }`}
    >
      {compactStrip !== undefined && (
        <div
          inert={!collapsed}
          className={`grid min-w-0 transition-[grid-template-rows,opacity] duration-[var(--duration-medium2)] ease-standard medium:hidden ${
            collapsed
              ? 'visible grid-rows-[1fr] opacity-100'
              : 'invisible grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="min-h-0 min-w-0 overflow-hidden">{compactStrip}</div>
        </div>
      )}

      <div
        id={boardId}
        inert={collapsed}
        className={`grid min-w-0 transition-[grid-template-rows,opacity] duration-[var(--duration-medium2)] ease-standard medium:visible medium:grid-rows-[1fr] medium:opacity-100 ${
          collapsed
            ? 'invisible grid-rows-[0fr] opacity-0'
            : 'visible grid-rows-[1fr] opacity-100'
        }`}
      >
        <div className="min-h-0 min-w-0 overflow-hidden">{board}</div>
      </div>
    </div>
  )
}
