import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { INITIAL_BOARD_MODE_STATE, boardModeReducer } from './boardMode'
import type { BoardModeEvent, BoardModeState } from './boardMode'

const PHONE_MAX_WIDTH_QUERY = '(max-width: 599px)'
const COARSE_POINTER_QUERY = '(pointer: coarse)'
const TRANSITION_SETTLE_MS = 450

function isPhoneViewport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(PHONE_MAX_WIDTH_QUERY).matches
  )
}

function isCoarsePointer(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(COARSE_POINTER_QUERY).matches
  )
}

function readIsPhoneSticky(stack: HTMLElement | null): boolean {
  if (stack === null || !isPhoneViewport()) {
    return false
  }
  return window.getComputedStyle(stack).position === 'sticky'
}

export interface UsePhoneBoardModeResult {
  mode: BoardModeState['mode']
  collapsed: boolean
  handleSearchFocus: () => void
  handleSearchBlur: () => void
  handleToggle: () => void
}

export function usePhoneBoardMode(
  stackRef: RefObject<HTMLElement | null>,
  championsCardRef: RefObject<HTMLElement | null>,
  onModeChange?: (previousMode: BoardModeState['mode'], nextMode: BoardModeState['mode']) => void,
): UsePhoneBoardModeResult {
  const [state, setState] = useState<BoardModeState>(INITIAL_BOARD_MODE_STATE)
  const stateRef = useRef<BoardModeState>(INITIAL_BOARD_MODE_STATE)
  const onModeChangeRef = useRef(onModeChange)
  useLayoutEffect(() => {
    onModeChangeRef.current = onModeChange
  }, [onModeChange])

  const isPhoneStickyRef = useRef(false)
  const lastScrollYRef = useRef(0)
  const prevStackHeightRef = useRef<number | null>(null)
  const compensatingRef = useRef(false)
  const residualDeltaRef = useRef(0)
  const settleTimerRef = useRef<number | null>(null)
  const prevModeRef = useRef<BoardModeState['mode']>(INITIAL_BOARD_MODE_STATE.mode)

  const dispatch = useCallback((event: BoardModeEvent) => {
    const prev = stateRef.current
    const next = boardModeReducer(prev, event, isPhoneStickyRef.current)
    if (next === prev) {
      return
    }
    stateRef.current = next
    setState(next)
    if (next.mode !== prev.mode) {
      onModeChangeRef.current?.(prev.mode, next.mode)
    }
  }, [])

  const applyHeightCompensation = useCallback(() => {
    const stack = stackRef.current
    if (stack === null) {
      return
    }
    const currentHeight = stack.getBoundingClientRect().height
    const prevHeight = prevStackHeightRef.current
    prevStackHeightRef.current = currentHeight

    if (!compensatingRef.current || prevHeight === null) {
      return
    }

    const rawDelta = currentHeight - prevHeight
    if (Math.abs(rawDelta) < 0.01) {
      return
    }

    const desiredDelta = rawDelta + residualDeltaRef.current
    const scrollBefore = window.scrollY
    window.scrollBy(0, desiredDelta)
    const actualApplied = window.scrollY - scrollBefore
    residualDeltaRef.current =
      window.scrollY > 0 ? desiredDelta - actualApplied : 0
    lastScrollYRef.current += actualApplied
  }, [stackRef])

  useLayoutEffect(() => {
    if (prevModeRef.current === state.mode) {
      return
    }
    prevModeRef.current = state.mode
    const stack = stackRef.current
    const stickyTop =
      stack === null ? 0 : parseFloat(window.getComputedStyle(stack).top) || 0
    const isStuckAtTop =
      stack !== null && stack.getBoundingClientRect().top <= stickyTop + 1

    compensatingRef.current = isStuckAtTop
    residualDeltaRef.current = 0

    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current)
    }

    if (isStuckAtTop) {
      applyHeightCompensation()
      settleTimerRef.current = window.setTimeout(() => {
        compensatingRef.current = false
        residualDeltaRef.current = 0
        settleTimerRef.current = null
      }, TRANSITION_SETTLE_MS)
    } else if (stack !== null) {
      prevStackHeightRef.current = stack.getBoundingClientRect().height
    }
  }, [state.mode, stackRef, applyHeightCompensation])

  useEffect(() => {
    const stack = stackRef.current
    if (stack === null) {
      return
    }

    lastScrollYRef.current = window.scrollY
    prevStackHeightRef.current = stack.getBoundingClientRect().height

    function syncSticky() {
      const nextSticky = readIsPhoneSticky(stackRef.current)
      isPhoneStickyRef.current = nextSticky
      dispatch({ type: 'stickyChanged', isSticky: nextSticky })
    }

    syncSticky()

    let rafId: number | null = null

    function handleScroll() {
      if (rafId !== null) {
        return
      }
      rafId = window.requestAnimationFrame(() => {
        rafId = null
        const currentScrollY = window.scrollY
        const deltaY = currentScrollY - lastScrollYRef.current
        lastScrollYRef.current = currentScrollY

        if (deltaY === 0 || !isPhoneStickyRef.current) {
          return
        }

        const stackEl = stackRef.current
        const cardEl = championsCardRef.current
        if (stackEl === null || cardEl === null) {
          return
        }

        const stickyTop = parseFloat(window.getComputedStyle(stackEl).top) || 0
        const distanceBelowTop = stickyTop - cardEl.getBoundingClientRect().top
        const direction = deltaY > 0 ? 'down' : 'up'

        dispatch({
          type: 'scrolled',
          distanceBelowTop,
          direction,
        })
      })
    }

    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            applyHeightCompensation()
          })
        : null
    observer?.observe(stack)

    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', syncSticky)

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current)
        settleTimerRef.current = null
      }
      observer?.disconnect()
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', syncSticky)
    }
  }, [stackRef, championsCardRef, dispatch, applyHeightCompensation])

  const handleSearchFocus = useCallback(() => {
    const nextSticky = readIsPhoneSticky(stackRef.current)
    isPhoneStickyRef.current = nextSticky
    dispatch({
      type: 'searchFocusChanged',
      focused: true,
      isTouch: isCoarsePointer(),
    })
  }, [stackRef, dispatch])

  const handleSearchBlur = useCallback(() => {
    dispatch({ type: 'searchFocusChanged', focused: false })
  }, [dispatch])

  const handleToggle = useCallback(() => {
    const nextSticky = readIsPhoneSticky(stackRef.current)
    isPhoneStickyRef.current = nextSticky
    dispatch({ type: 'toggled' })
  }, [stackRef, dispatch])

  return {
    mode: state.mode,
    collapsed: state.mode === 'collapsed',
    handleSearchFocus,
    handleSearchBlur,
    handleToggle,
  }
}
