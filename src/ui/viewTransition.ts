import { flushSync } from 'react-dom'

export const MAX_NAMED_CHAMPION_TILES = 48
export const PINNED_DRAFT_STACK_TRANSITION_CLASS = 'pinned-draft-stack'
export const PINNED_DRAFT_TOOLBAR_TRANSITION_CLASS = 'pinned-draft-toolbar'

interface ViewTransitionResult {
  ready: Promise<void>
  finished: Promise<void>
  updateCallbackDone: Promise<void>
  skipTransition?: () => void
}

export type AllowedViewTransitionTrigger =
  | 'draft-class-filter'
  | 'draft-status-filter'
  | 'draft-pick'
  | 'draft-ban'
  | 'draft-clear'

export type ViewTransitionTrigger =
  | AllowedViewTransitionTrigger
  | 'search'
  | 'record'
  | 'undo'
  | 'tab-switch'
  | 'scroll'
  | 'batch-load'
  | 'sheet'

const ALLOWED_VIEW_TRANSITION_TRIGGERS: ReadonlySet<string> =
  new Set<AllowedViewTransitionTrigger>([
    'draft-class-filter',
    'draft-status-filter',
    'draft-pick',
    'draft-ban',
    'draft-clear',
  ])

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionResult
}

let activeTransition: ViewTransitionResult | null = null
let activeScrollSkipListener: (() => void) | null = null

function detachScrollSkipListener(): void {
  if (activeScrollSkipListener !== null && typeof window !== 'undefined') {
    window.removeEventListener('scroll', activeScrollSkipListener)
  }
  activeScrollSkipListener = null
}

export function skipActiveViewTransition(): void {
  const current = activeTransition
  activeTransition = null
  detachScrollSkipListener()
  current?.skipTransition?.()
}

export function shouldAnimate(
  trigger: ViewTransitionTrigger,
  apiAvailable: boolean,
  prefersReducedMotion: boolean,
  isDraftTabActive: boolean,
): boolean {
  return (
    isDraftTabActive &&
    apiAvailable &&
    !prefersReducedMotion &&
    ALLOWED_VIEW_TRANSITION_TRIGGERS.has(trigger)
  )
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
  trigger: AllowedViewTransitionTrigger,
  isDraftTabActive: boolean,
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

  if (
    !shouldAnimate(trigger, apiAvailable, prefersReducedMotion, isDraftTabActive)
  ) {
    update()
    return
  }

  detachScrollSkipListener()
  const transition = transitionDocument.startViewTransition?.(() =>
    flushSync(update),
  )
  if (!transition) {
    return
  }

  activeTransition = transition
  const onScroll = () => {
    if (activeTransition === transition) {
      skipActiveViewTransition()
    }
  }
  activeScrollSkipListener = onScroll
  window.addEventListener('scroll', onScroll, { passive: true, once: true })

  const clearIfCurrent = () => {
    if (activeTransition === transition) {
      activeTransition = null
      detachScrollSkipListener()
    }
  }

  const rethrowUnexpectedError = (error: unknown) => {
    if (!isViewTransitionCancellation(error)) throw error
  }
  void transition.ready.catch(rethrowUnexpectedError)
  void transition.updateCallbackDone.catch(rethrowUnexpectedError)
  void transition.finished.catch(rethrowUnexpectedError).finally(clearIfCurrent)
}