import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ImportedSeries } from '../data/seriesImport'
import { Button } from './Button'
import { FilterChip } from './FilterChip'
import { Icon } from './Icon'
import { SelectField } from './SelectField'
import { SeriesListItem } from './SeriesListItem'
import { TextField } from './TextField'
import {
  formatSeriesCountLine,
  getSeriesRowKeys,
  isCompleteImportedSeries,
  shouldLoadMoreSeries,
} from './realSeries'
import { useHasOpenDialog } from './useHasOpenDialog'

const INFINITE_SCROLL_ROOT_MARGIN = '0px 0px 200% 0px'
const STICKY_TAB_TOP_CLEARANCE_PX = 56
const TOP_BUTTON_TRIGGER_ROW_INDEX = 19

const SERIES_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export interface RealSeriesListProps {
  events: readonly string[]
  selectedEvent: string
  searchQuery: string
  completeOnly: boolean
  filteredSeries: readonly ImportedSeries[]
  visibleCount: number
  onEventChange: (event: string) => void
  onSearchQueryChange: (query: string) => void
  onCompleteOnlyChange: (completeOnly: boolean) => void
  onOpenSeries: (
    series: ImportedSeries,
    triggerElement: HTMLElement | null,
  ) => void
  onLoadMore: () => void
}

function formatSeriesDate(scheduledStart: string): string {
  const trimmed = scheduledStart.trim()
  if (trimmed.length === 0) {
    return 'Date unavailable'
  }

  const parsedMs = Date.parse(trimmed)
  if (Number.isNaN(parsedMs)) {
    return trimmed
  }

  return SERIES_DATE_FORMATTER.format(new Date(parsedMs))
}

function getSeriesWarningLabel(series: ImportedSeries): string | null {
  if (series.teams === null || series.games.length === 0) {
    return 'Missing game data'
  }
  if (!isCompleteImportedSeries(series)) {
    return 'Incomplete game data'
  }
  if (
    series.scheduledStart.trim().length === 0 ||
    series.event.trim().length === 0 ||
    series.teamsLabel.trim().length === 0
  ) {
    return 'Missing schedule details'
  }

  return null
}

function getDisplayTeamsLabel(series: ImportedSeries): string {
  if (series.teamsLabel.trim().length > 0) {
    return series.teamsLabel
  }
  if (series.teams !== null) {
    return `${series.teams[0].name} vs ${series.teams[1].name}`
  }

  return 'Teams unavailable'
}

export function RealSeriesList({
  events,
  selectedEvent,
  searchQuery,
  completeOnly,
  filteredSeries,
  visibleCount,
  onEventChange,
  onSearchQueryChange,
  onCompleteOnlyChange,
  onOpenSeries,
  onLoadMore,
}: RealSeriesListProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const observerRef = useRef<IntersectionObserver | null>(null)
  const onLoadMoreRef = useRef(onLoadMore)
  const onOpenSeriesRef = useRef(onOpenSeries)
  const renderedCountRef = useRef(0)
  const filteredCountRef = useRef(0)
  const requestedFromCountRef = useRef<number | null>(null)
  const [scrolledPastTwentieth, setScrolledPastTwentieth] = useState(false)
  const hasOpenDialog = useHasOpenDialog()

  const eventOptions = useMemo(
    () => [
      { value: '', label: 'All events' },
      ...events.map((eventName) => ({
        value: eventName,
        label: eventName,
      })),
    ],
    [events],
  )

  const rowItems = useMemo(() => {
    const rowKeys = getSeriesRowKeys(filteredSeries)
    return filteredSeries.map((series, index) => ({
      rowKey: rowKeys[index] ?? `missing-id-${index}`,
      series,
      dateLabel: formatSeriesDate(series.scheduledStart),
      eventLabel: series.event.trim() || 'Unknown event',
      stageLabel: series.stage.trim() || 'Stage unavailable',
      teamsLabel: getDisplayTeamsLabel(series),
      usableGamesCount: series.validGameCount,
      totalGamesCount: series.games.length,
      hasMissingData: getSeriesWarningLabel(series) !== null,
    }))
  }, [filteredSeries])

  const visibleRowItems = rowItems.slice(0, visibleCount)
  const hasMore = visibleRowItems.length < filteredSeries.length
  const countLineText = formatSeriesCountLine(
    visibleRowItems.length,
    filteredSeries.length,
  )
  const twentiethSeries =
    visibleRowItems.length > TOP_BUTTON_TRIGGER_ROW_INDEX
      ? (filteredSeries[TOP_BUTTON_TRIGGER_ROW_INDEX] ?? null)
      : null
  const showTopButton =
    twentiethSeries !== null && scrolledPastTwentieth && !hasOpenDialog

  useEffect(() => {
    onLoadMoreRef.current = onLoadMore
    onOpenSeriesRef.current = onOpenSeries
    renderedCountRef.current = visibleRowItems.length
    filteredCountRef.current = filteredSeries.length
  }, [onLoadMore, onOpenSeries, visibleRowItems.length, filteredSeries.length])

  const handleOpenSeries = useCallback(
    (series: ImportedSeries, triggerElement: HTMLElement | null) => {
      onOpenSeriesRef.current(series, triggerElement)
    },
    [],
  )

  const requestNextBatchIfNeeded = useCallback(() => {
    const sentinel = sentinelRef.current
    const renderedCount = renderedCountRef.current
    const filteredCount = filteredCountRef.current

    if (!sentinel || sentinel.getClientRects().length === 0) {
      return
    }
    if (requestedFromCountRef.current === renderedCount) {
      return
    }

    const viewportHeight = window.innerHeight
    const sentinelDistance = sentinel.getBoundingClientRect().top - viewportHeight
    if (
      shouldLoadMoreSeries({
        renderedCount,
        filteredCount,
        sentinelDistance,
        viewportHeight,
      })
    ) {
      requestedFromCountRef.current = renderedCount
      onLoadMoreRef.current()
    }
  }, [])

  useEffect(() => {
    if (typeof IntersectionObserver !== 'function') {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          requestNextBatchIfNeeded()
        }
      },
      { rootMargin: INFINITE_SCROLL_ROOT_MARGIN },
    )
    observerRef.current = observer

    return () => {
      observer.disconnect()
      observerRef.current = null
    }
  }, [requestNextBatchIfNeeded])

  useEffect(() => {
    requestedFromCountRef.current = null

    const observer = observerRef.current
    const sentinel = sentinelRef.current
    if (observer) {
      observer.disconnect()
      if (hasMore && sentinel !== null) {
        observer.observe(sentinel)
      }
    }

    if (hasMore) {
      requestNextBatchIfNeeded()
    }
  }, [
    hasMore,
    visibleRowItems.length,
    filteredSeries.length,
    requestNextBatchIfNeeded,
  ])

  useEffect(() => {
    if ((!hasMore && twentiethSeries === null) || typeof window === 'undefined') {
      return
    }

    let rafId: number | null = null

    function runScrollChecks() {
      rafId = null
      if (hasMore) {
        requestNextBatchIfNeeded()
      }
      if (twentiethSeries !== null) {
        const twentiethRow = listRef.current?.children.item(
          TOP_BUTTON_TRIGGER_ROW_INDEX,
        )
        if (twentiethRow && twentiethRow.getClientRects().length > 0) {
          setScrolledPastTwentieth(
            twentiethRow.getBoundingClientRect().bottom <= 0,
          )
        }
      }
    }

    function scheduleScrollChecks() {
      if (rafId !== null) {
        return
      }
      if (typeof window.requestAnimationFrame === 'function') {
        rafId = window.requestAnimationFrame(runScrollChecks)
      } else {
        runScrollChecks()
      }
    }

    window.addEventListener('scroll', scheduleScrollChecks, {
      passive: true,
    })
    window.addEventListener('resize', scheduleScrollChecks, {
      passive: true,
    })

    return () => {
      window.removeEventListener('scroll', scheduleScrollChecks)
      window.removeEventListener('resize', scheduleScrollChecks)
      if (rafId !== null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId)
      }
    }
  }, [hasMore, twentiethSeries, requestNextBatchIfNeeded])

  useEffect(() => {
    if (twentiethSeries === null) {
      return
    }

    const twentiethRow = listRef.current?.children.item(
      TOP_BUTTON_TRIGGER_ROW_INDEX,
    )
    if (!twentiethRow) {
      return
    }

    if (twentiethRow.getClientRects().length > 0) {
      setScrolledPastTwentieth(twentiethRow.getBoundingClientRect().bottom <= 0)
    }

    if (typeof IntersectionObserver !== 'function') {
      return
    }

    const observer = new IntersectionObserver((entries) => {
      const latest = entries[entries.length - 1]
      if (!latest) {
        return
      }
      setScrolledPastTwentieth(
        !latest.isIntersecting && latest.boundingClientRect.top < 0,
      )
    })
    observer.observe(twentiethRow)

    return () => {
      observer.disconnect()
    }
  }, [twentiethSeries])

  function scrollListToTopIfScrolledPast() {
    const section = sectionRef.current
    if (!section) {
      return
    }
    const top = section.getBoundingClientRect().top
    if (top < STICKY_TAB_TOP_CLEARANCE_PX) {
      section.scrollIntoView({ block: 'start', behavior: 'auto' })
    }
  }

  function handleEventChange(nextEvent: string) {
    setScrolledPastTwentieth(false)
    onEventChange(nextEvent)
    scrollListToTopIfScrolledPast()
  }

  function handleSearchQueryChange(nextQuery: string) {
    setScrolledPastTwentieth(false)
    onSearchQueryChange(nextQuery)
    scrollListToTopIfScrolledPast()
  }

  function handleCompleteOnlyChange(nextCompleteOnly: boolean) {
    setScrolledPastTwentieth(false)
    onCompleteOnlyChange(nextCompleteOnly)
    scrollListToTopIfScrolledPast()
  }

  function handleBackToTopClick() {
    sectionRef.current?.scrollIntoView({
      block: 'start',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
    headingRef.current?.focus({ preventScroll: true })
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Imported series list"
      className="flex min-w-0 flex-col"
    >
      <div className="min-w-0 rounded-large border border-outline-variant bg-surface-container-high p-4 shadow-level-3 medium:p-5">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="focus-ring min-w-0 truncate rounded-extra-small text-title-medium font-semibold text-on-surface"
          >
            Imported series
          </h2>
          <span className="shrink-0 rounded-full border border-outline-variant bg-surface-container-high px-2.5 py-0.5 text-label-small font-semibold text-on-surface tabular-nums">
            {filteredSeries.length} series
          </span>
        </div>

        <div className="mt-3.5 min-w-0 space-y-4 rounded-medium border border-outline-variant bg-surface-container-low p-3.5">
          <SelectField
            label="Event"
            value={selectedEvent}
            onChange={handleEventChange}
            options={eventOptions}
            className="min-w-0 w-full"
          />

          <TextField
            type="search"
            label="Team search"
            leadingIcon="search"
            value={searchQuery}
            onChange={handleSearchQueryChange}
            placeholder="Search teams…"
            className="min-w-0 w-full"
          />

          <div className="py-1">
            <FilterChip
              selected={completeOnly}
              onClick={() => handleCompleteOnlyChange(!completeOnly)}
            >
              Complete series only
            </FilterChip>
          </div>
        </div>
      </div>

      {filteredSeries.length === 0 ? (
        <p className="mt-4 rounded-medium border border-outline-variant bg-surface-container-low px-4 py-8 text-center text-body-small text-on-surface-variant">
          No imported series match the selected filters.
        </p>
      ) : (
        <>
          <ul
            ref={listRef}
            aria-label="Series results"
            className="mt-4 min-w-0 space-y-2"
          >
            {visibleRowItems.map((item) => (
              <SeriesListItem
                key={item.rowKey}
                series={item.series}
                dateLabel={item.dateLabel}
                eventLabel={item.eventLabel}
                stageLabel={item.stageLabel}
                teamsLabel={item.teamsLabel}
                usableGamesCount={item.usableGamesCount}
                totalGamesCount={item.totalGamesCount}
                hasMissingData={item.hasMissingData}
                onOpen={handleOpenSeries}
              />
            ))}
          </ul>

          {hasMore && (
            <div
              ref={sentinelRef}
              aria-hidden="true"
              data-series-scroll-sentinel=""
              className="h-px w-full"
            />
          )}

          <p
            data-series-count-line=""
            className="mt-3 text-center text-label-medium tabular-nums text-on-surface-variant"
          >
            {countLineText}
          </p>
        </>
      )}

      <div
        aria-hidden={!showTopButton}
        className={`series-top-button fixed right-4 bottom-[var(--extended-fab-bottom-offset)] z-20 transition-opacity duration-short3 ease-standard ${
          showTopButton ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <Button
          variant="tonal"
          aria-label="Back to top of series list"
          leadingIcon={<Icon name="arrow_upward" size={18} />}
          tabIndex={showTopButton ? 0 : -1}
          onClick={() => handleBackToTopClick()}
          className="shadow-level-2"
        >
          Top
        </Button>
      </div>
    </section>
  )
}


