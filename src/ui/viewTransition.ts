import { flushSync } from 'react-dom'

export const MAX_NAMED_CHAMPION_TILES = 48
export const PINNED_DRAFT_STACK_TRANSITION_CLASS = 'pinned-draft-stack'
export const PINNED_DRAFT_TOOLBAR_TRANSITION_CLASS = 'pinned-draft-toolbar'

interface ViewTransitionResult {
  ready: Promise<void>
  finished: Promise<void>
  updateCallbackDone: Promise<void>
}

export type ViewTransitionTrigger =
  | 'filter'
  | 'champion'
  | 'search'
  | 'record'
  | 'undo'

type AnimatedViewTransitionTrigger = 'filter' | 'champion'

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionResult
}

export function shouldAnimate(
  trigger: ViewTransitionTrigger,
  apiAvailable: boolean,
  prefersReducedMotion: boolean,
): boolean {
  const isEligibleTrigger = trigger === 'filter' || trigger === 'champion'
  return isEligibleTrigger && apiAvailable && !prefersReducedMotion
}

export function isViewTransitionCancellation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('name' in error)) {
    return false
  }

  if (error.name === 'AbortError') {
    return true
  }

  return (
    error.name === 'InvalidStateError' &&
    'message' in error &&
    error.message ===
      'Transition was aborted because of invalid state. Snapshot capture failed'
  )
}

export function getChampionViewTransitionName(
  grid: 'draft' | 'pools',
  championId: string,
): string {
  const encodedId = Array.from(
    championId,
    (character) => character.codePointAt(0)?.toString(16) ?? '0',
  ).join('-')

  return `${grid}-champion-${encodedId || 'empty'}`
}

export function runWithTransition(
  trigger: AnimatedViewTransitionTrigger,
  update: () => void,
): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    update()
    return
  }

  const transitionDocument = document as DocumentWithViewTransition
  const apiAvailable =
    typeof transitionDocument.startViewTransition === 'function'
  const prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches

  if (!shouldAnimate(trigger, apiAvailable, prefersReducedMotion)) {
    update()
    return
  }

  const transition = transitionDocument.startViewTransition?.(() =>
    flushSync(update),
  )
  const rethrowUnexpectedError = (error: unknown) => {
    if (!isViewTransitionCancellation(error)) throw error
  }
  void transition?.ready.catch(rethrowUnexpectedError)
  void transition?.updateCallbackDone.catch(rethrowUnexpectedError)
  void transition?.finished.catch(rethrowUnexpectedError)
}