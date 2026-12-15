import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEventHandler,
  type ReactNode,
} from 'react'
import { shouldShowHorizontalFade } from './teamTendenciesUi'

export type HorizontalScrollFadeTone = 'surface' | 'surface-container-low'

export interface HorizontalScrollFadeRowProps {
  ariaLabelledBy?: string
  ariaLabel?: string
  fadeTone: HorizontalScrollFadeTone
  wrapperClassName?: string
  scrollerClassName: string
  fadeClassName?: string
  scrollerTestAttr?: 'data-class-filter-row' | 'data-role-filter-row'
  recheckKey?: unknown
  initialShowFade?: boolean
  onFocus?: FocusEventHandler<HTMLDivElement>
  children: ReactNode
}

const FADE_GRADIENT_BY_TONE: Record<HorizontalScrollFadeTone, string> = {
  surface: 'bg-gradient-to-l from-surface via-surface/80 to-surface/0',
  'surface-container-low':
    'bg-gradient-to-l from-surface-container-low via-surface-container-low/80 to-surface-container-low/0',
}

export function HorizontalScrollFadeRow({
  ariaLabelledBy,
  ariaLabel,
  fadeTone,
  wrapperClassName,
  scrollerClassName,
  fadeClassName,
  scrollerTestAttr,
  recheckKey,
  initialShowFade = false,
  onFocus,
  children,
}: HorizontalScrollFadeRowProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const [showFade, setShowFade] = useState<boolean>(initialShowFade)

  const updateFade = useCallback(() => {
    const element = scrollerRef.current
    if (element === null) {
      return
    }
    const next = shouldShowHorizontalFade(
      element.scrollLeft,
      element.clientWidth,
      element.scrollWidth,
    )
    setShowFade((current) => (current === next ? current : next))
  }, [])

  useEffect(() => {
    let cancelled = false
    const runUpdate = () => {
      if (!cancelled) {
        updateFade()
      }
    }

    runUpdate()
    const frameId =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(runUpdate)
        : null

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(runUpdate)
    }

    const element = scrollerRef.current
    if (element === null) {
      return () => {
        cancelled = true
        if (frameId !== null && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(frameId)
        }
      }
    }

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(runUpdate)
      observer.observe(element)
      return () => {
        cancelled = true
        if (frameId !== null && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(frameId)
        }
        observer.disconnect()
      }
    }

    window.addEventListener('resize', runUpdate)
    return () => {
      cancelled = true
      if (frameId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(frameId)
      }
      window.removeEventListener('resize', runUpdate)
    }
  }, [updateFade, recheckKey])

  const wrapperClasses = wrapperClassName
    ? `relative min-w-0 ${wrapperClassName}`
    : 'relative min-w-0'
  const fadeClasses = [
    'pointer-events-none absolute inset-y-0 right-0 z-10 w-8',
    FADE_GRADIENT_BY_TONE[fadeTone],
    fadeClassName ?? '',
  ]
    .filter((part) => part.length > 0)
    .join(' ')

  const dataAttrs =
    scrollerTestAttr === 'data-class-filter-row'
      ? { 'data-class-filter-row': '' }
      : scrollerTestAttr === 'data-role-filter-row'
        ? { 'data-role-filter-row': '' }
        : {}

  return (
    <div className={wrapperClasses}>
      <div
        ref={scrollerRef}
        role="group"
        aria-labelledby={ariaLabelledBy}
        aria-label={ariaLabel}
        onScroll={updateFade}
        onFocus={onFocus}
        className={scrollerClassName}
        {...dataAttrs}
      >
        {children}
      </div>
      {showFade && (
        <div
          aria-hidden="true"
          data-horizontal-scroll-fade=""
          className={fadeClasses}
        />
      )}
    </div>
  )
}
