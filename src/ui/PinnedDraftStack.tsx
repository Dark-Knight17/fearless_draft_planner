import type { ReactNode, Ref } from 'react'
import { PINNED_DRAFT_STACK_TRANSITION_CLASS } from './viewTransition'

export interface PinnedDraftStackProps {
  ref?: Ref<HTMLDivElement>
  board: ReactNode
  filterBar: ReactNode
}

export function PinnedDraftStack({
  ref,
  board,
  filterBar,
}: PinnedDraftStackProps) {
  return (
    <div
      ref={ref}
      className={`${PINNED_DRAFT_STACK_TRANSITION_CLASS} sticky top-[var(--draft-tab-row-height)] z-20 isolate -mx-4 min-w-0 border-b border-outline-variant bg-surface-container px-1.5 pt-2 pb-1 shadow-level-1 medium:-mx-6 medium:px-6 medium:pt-2 medium:pb-1.5 short:static short:top-auto short:z-auto short:shadow-level-0`}
    >
      <div className="min-w-0">{board}</div>
      <div className="mt-1.5 min-w-0">{filterBar}</div>
    </div>
  )
}
