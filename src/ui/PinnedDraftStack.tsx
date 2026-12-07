import type { ReactNode, Ref } from 'react'
import { PINNED_DRAFT_STACK_TRANSITION_CLASS } from './viewTransition'

export interface PinnedDraftStackProps {
  ref?: Ref<HTMLDivElement>
  board: ReactNode
}

export function PinnedDraftStack({ ref, board }: PinnedDraftStackProps) {
  return (
    <div
      ref={ref}
      className={`${PINNED_DRAFT_STACK_TRANSITION_CLASS} sticky top-[var(--draft-tab-row-height)] z-20 isolate -mx-4 min-w-0 border-b border-outline-variant bg-surface px-4 py-2 medium:-mx-6 medium:px-6 pin:border-b-0 short:static short:top-auto short:z-auto`}
    >
      <div className="min-w-0">{board}</div>
    </div>
  )
}
