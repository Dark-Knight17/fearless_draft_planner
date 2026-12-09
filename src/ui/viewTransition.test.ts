import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  PINNED_DRAFT_STACK_TRANSITION_CLASS,
  PINNED_DRAFT_TOOLBAR_TRANSITION_CLASS,
  getChampionViewTransitionName,
  MAX_NAMED_CHAMPION_TILES,
  isViewTransitionCancellation,
  runWithTransition,
  shouldAnimate,
  skipActiveViewTransition,
} from './viewTransition'
import type {
  AllowedViewTransitionTrigger,
  ViewTransitionTrigger,
} from './viewTransition'

const ALLOWED_TRIGGERS: readonly AllowedViewTransitionTrigger[] = [
  'draft-class-filter',
  'draft-status-filter',
  'draft-pick',
  'draft-ban',
  'draft-clear',
]

const DISALLOWED_TRIGGERS: readonly ViewTransitionTrigger[] = [
  'search',
  'record',
  'undo',
  'tab-switch',
  'scroll',
  'batch-load',
  'sheet',
]

describe('shouldAnimate', () => {
  it('runs for every allowed Draft-tab trigger when active, supported and motion is allowed', () => {
    for (const trigger of ALLOWED_TRIGGERS) {
      expect(shouldAnimate(trigger, true, false, true)).toBe(true)
    }
  })

  it('skips every allowed trigger when the Draft tab is not active', () => {
    for (const trigger of ALLOWED_TRIGGERS) {
      expect(shouldAnimate(trigger, true, false, false)).toBe(false)
    }
  })

  it('skips when the API is unavailable', () => {
    for (const trigger of ALLOWED_TRIGGERS) {
      expect(shouldAnimate(trigger, false, false, true)).toBe(false)
    }
  })

  it('skips when reduced motion is requested', () => {
    for (const trigger of ALLOWED_TRIGGERS) {
      expect(shouldAnimate(trigger, true, true, true)).toBe(false)
    }
  })

  it('skips every non-Draft or disallowed trigger even while Draft tab is active', () => {
    for (const trigger of DISALLOWED_TRIGGERS) {
      expect(shouldAnimate(trigger, true, false, true)).toBe(false)
    }
  })
})

describe('runWithTransition and skipActiveViewTransition', () => {
  afterEach(() => {
    skipActiveViewTransition()
    vi.unstubAllGlobals()
  })

  function installMockTransition() {
    const skipTransition = vi.fn()
    let resolveFinished: (() => void) | undefined
    const finished = new Promise<void>((resolve) => {
      resolveFinished = resolve
    })
    const startViewTransition = vi.fn((callback: () => void) => {
      callback()
      return {
        ready: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        finished,
        skipTransition,
      }
    })
    const listeners = new Map<string, Set<() => void>>()
    const mockWindow = {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
      addEventListener: vi.fn((type: string, listener: () => void) => {
        let set = listeners.get(type)
        if (!set) {
          set = new Set()
          listeners.set(type, set)
        }
        set.add(listener)
      }),
      removeEventListener: vi.fn((type: string, listener: () => void) => {
        listeners.get(type)?.delete(listener)
      }),
      dispatchScroll: () => {
        for (const listener of Array.from(listeners.get('scroll') ?? [])) {
          listener()
        }
      },
    }
    vi.stubGlobal('document', { startViewTransition })
    vi.stubGlobal('window', mockWindow)
    return {
      startViewTransition,
      skipTransition,
      mockWindow,
      finish: () => resolveFinished?.(),
    }
  }

  it('runs update without starting a view transition when Draft tab is not active', () => {
    const { startViewTransition } = installMockTransition()
    const update = vi.fn()

    runWithTransition('draft-pick', false, update)

    expect(update).toHaveBeenCalledTimes(1)
    expect(startViewTransition).not.toHaveBeenCalled()
  })

  it('skips an in-flight transition when skipActiveViewTransition is called', () => {
    const { startViewTransition, skipTransition, finish } =
      installMockTransition()
    const update = vi.fn()

    runWithTransition('draft-class-filter', true, update)

    expect(startViewTransition).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledTimes(1)

    skipActiveViewTransition()
    expect(skipTransition).toHaveBeenCalledTimes(1)

    skipActiveViewTransition()
    expect(skipTransition).toHaveBeenCalledTimes(1)
    finish()
  })

  it('skips an in-flight transition when the window scrolls', () => {
    const { skipTransition, mockWindow, finish } = installMockTransition()

    runWithTransition('draft-ban', true, () => {})
    mockWindow.dispatchScroll()

    expect(skipTransition).toHaveBeenCalledTimes(1)
    finish()
  })
})

describe('isViewTransitionCancellation', () => {
  it('recognizes an aborted transition', () => {
    expect(isViewTransitionCancellation({ name: 'AbortError' })).toBe(true)
  })

  it('recognizes the browser snapshot-capture failure as a canceled transition', () => {
    expect(
      isViewTransitionCancellation({
        name: 'InvalidStateError',
        message:
          'Transition was aborted because of invalid state. Snapshot capture failed',
      }),
    ).toBe(true)
  })

  it('does not classify other failures as cancellations', () => {
    expect(isViewTransitionCancellation(new Error('Update failed'))).toBe(
      false,
    )
    expect(
      isViewTransitionCancellation({
        name: 'InvalidStateError',
        message: 'Unexpected application state',
      }),
    ).toBe(false)
  })
})

describe('champion view transition names', () => {
  it('creates stable, valid, distinct CSS identifiers from champion ids', () => {
    const firstName = getChampionViewTransitionName('draft', 'Aatrox')

    expect(firstName).toBe('draft-champion-41-61-74-72-6f-78')
    expect(getChampionViewTransitionName('draft', 'Aatrox')).toBe(firstName)
    expect(getChampionViewTransitionName('draft', 'Ahri')).not.toBe(firstName)
    expect(getChampionViewTransitionName('pools', 'Aatrox')).not.toBe(firstName)
    expect(firstName).toMatch(/^(draft|pools)-champion-[a-z0-9-]+$/)
  })

  it('sets the named tile cap to 48', () => {
    expect(MAX_NAMED_CHAMPION_TILES).toBe(48)
  })
})

describe('pinned draft stack view transition styles', () => {
  it('uses the class name scoped to the pinned draft stack transition selector', () => {
    expect(PINNED_DRAFT_STACK_TRANSITION_CLASS).toBe('pinned-draft-stack')
  })

  it('uses the class name scoped to the pinned draft toolbar transition selector', () => {
    expect(PINNED_DRAFT_TOOLBAR_TRANSITION_CLASS).toBe('pinned-draft-toolbar')
  })
})