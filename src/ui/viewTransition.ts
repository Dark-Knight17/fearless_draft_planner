import { flushSync } from 'react-dom'

export const MAX_NAMED_CHAMPION_TILES = 48

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => unknown
}

export function shouldRunViewTransition(
  apiAvailable: boolean,
  prefersReducedMotion: boolean,
): boolean {
  return apiAvailable && !prefersReducedMotion
}

export function getChampionViewTransitionName(championId: string): string {
  const encodedId = Array.from(
    championId,
    (character) => character.codePointAt(0)?.toString(16) ?? '0',
  ).join('-')

  return `champion-${encodedId || 'empty'}`
}

export function runWithTransition(update: () => void): void {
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

  if (!shouldRunViewTransition(apiAvailable, prefersReducedMotion)) {
    update()
    return
  }

  transitionDocument.startViewTransition?.(() => flushSync(update))
}