import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import type { Champion } from '../data/championParser'
import {
  formatTendencyRecord,
  MIN_SHARED_STARTING_PLAYERS,
  type TendencyTimeWindow,
  type VsTeamDelta,
} from '../data/teamTendencies'
import type { Team } from '../engine/types'
import { Button } from './Button'
import { ChampionTile } from './ChampionTile'
import type { ChampionTileStatus } from './ChampionTile'
import { CHAMPION_GRID_LIST_CLASSES } from './championTileClasses'
import { CHAMPION_CLASSES, filterByClass } from './championFilters'
import type { ChampionClass } from './championFilters'
import { filterChampions } from './championSearch'
import { DialogShell } from './DialogShell'
import { FilterChip } from './FilterChip'
import { HorizontalScrollFadeRow } from './HorizontalScrollFadeRow'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { PoolEntry } from './PoolEntry'
import {
  ScoutingDataLoadNotice,
  type ScoutingDataLoadProps,
} from './ScoutingDataLoadNotice'
import { TextField } from './TextField'
import type { PoolCell, PoolCellCount } from './poolBoard'
import { getPrioRowMeta } from './poolMatrixClasses'
import {
  buildPickerTeamTendencies,
  formatPickerDeltaDisplay,
  formatPickerStatsSrText,
  formatPickerStatsSummarySegments,
  formatPlayedGroupHeading,
  formatUnplayedGroupHeading,
  sortPickerChampions,
  splitPickerChampionEntries,
  type PickerChampionEntry,
  type PickerRoleScope,
  type PickerSortMode,
} from './poolScouting'
import {
  formatPoolCountText,
  formatPoolSheetTitle,
  getPoolSheetInitialFocus,
} from './poolSheet'
import {
  DEFAULT_SCOUTING_FILTER,
  resolveEffectiveScoutingWindow,
  type LinkedScoutingContext,
  type ScoutingFilterState,
} from './scoutingFilter'
import {
  clampSheetDragOffset,
  computeSwipeVelocityPxPerMs,
  decideSheetRelease,
  shouldStartSheetDrag,
} from './sheetSwipe'
import type { SheetPointerSample } from './sheetSwipe'
import { reduceInfoToggletip } from './teamTendenciesUi'

interface WindowChipOption {
  value: TendencyTimeWindow
  label: string
  ariaLabel?: string
}

const PATCH_WINDOW_OPTIONS: readonly WindowChipOption[] = [
  { value: 'same-patch', label: 'Same patch' },
  { value: 'last-3-patches', label: 'Last 3', ariaLabel: 'Last 3 patches' },
  { value: 'all', label: 'All patches' },
]

const DATE_WINDOW_OPTIONS: readonly WindowChipOption[] = [
  { value: 'last-3-months', label: 'Last 3 months' },
  { value: 'last-6-months', label: 'Last 6 months' },
  { value: 'all', label: 'All dates' },
]

const PICKER_SORT_OPTIONS: readonly { value: PickerSortMode; label: string }[] =
  [
    { value: 'most-played', label: 'Most played' },
    { value: 'win-rate', label: 'Win rate' },
    { value: 'name', label: 'Name' },
  ]

function getDeltaColorClass(delta: VsTeamDelta): string {
  if (delta.kind === 'positive') {
    return 'text-semi-prio'
  }
  if (delta.kind === 'negative') {
    return 'text-error'
  }
  return 'text-on-surface-variant'
}

interface ClassFilterOption {
  value: ChampionClass | null
  label: string
}

const CLASS_FILTER_OPTIONS: readonly ClassFilterOption[] = [
  { value: null, label: 'All' },
  ...CHAMPION_CLASSES.map((championClass) => ({
    value: championClass,
    label: championClass,
  })),
]

const SHEET_DIALOG_CLASSES =
  'sheet-shell fixed inset-x-0 bottom-0 top-auto m-0 mx-auto w-full max-w-[640px] max-h-[92dvh] overflow-hidden overscroll-contain rounded-t-extra-large border-0 border-t border-outline-variant bg-surface-container-low p-0 text-on-surface shadow-level-1 backdrop:bg-scrim/32 expanded:inset-y-0 expanded:right-0 expanded:left-auto expanded:mx-0 expanded:mt-0 expanded:h-dvh expanded:max-h-dvh expanded:w-[400px] expanded:max-w-[400px] expanded:rounded-none expanded:rounded-l-large expanded:border-t-0 expanded:border-l expanded:border-outline/50'

export interface PoolCellSheetProps {
  cell: PoolCell | null
  triggerElement?: HTMLElement | null
  teamNames: Record<Team, string>
  championIds: readonly string[]
  count: PoolCellCount
  champions: readonly Champion[]
  championsById: ReadonlyMap<string, Champion>
  lockedIds: ReadonlySet<string>
  lockGameMap: ReadonlyMap<string, number>
  scoutingContext?: LinkedScoutingContext | null
  scoutingFilter?: ScoutingFilterState
  dataLoadProps?: ScoutingDataLoadProps
  onScoutingWindowChange?: (window: TendencyTimeWindow) => void
  onScoutingCurrentRosterChange?: (currentRosterOnly: boolean) => void
  initialRoleScope?: PickerRoleScope
  initialSortMode?: PickerSortMode
  initialChangeOpen?: boolean
  initialStatsInfoOpen?: boolean
  onClose: () => void
  onMissingTriggerFocus?: () => void
  onAddChampion: (
    cell: PoolCell,
    champion: Champion,
    status: ChampionTileStatus,
  ) => boolean
  onRemoveChampion: (cell: PoolCell, championId: string) => void
}

interface PoolCellSheetContentProps {
  cell: PoolCell
  titleId: string
  teamNames: Record<Team, string>
  championIds: readonly string[]
  count: PoolCellCount
  champions: readonly Champion[]
  championsById: ReadonlyMap<string, Champion>
  lockedIds: ReadonlySet<string>
  lockGameMap: ReadonlyMap<string, number>
  scoutingContext: LinkedScoutingContext | null
  scoutingFilter: ScoutingFilterState
  dataLoadProps?: ScoutingDataLoadProps
  onScoutingWindowChange?: (window: TendencyTimeWindow) => void
  onScoutingCurrentRosterChange?: (currentRosterOnly: boolean) => void
  initialRoleScope: PickerRoleScope
  initialSortMode: PickerSortMode
  initialChangeOpen: boolean
  initialStatsInfoOpen: boolean
  onRequestClose: () => void
  onAddChampion: (
    cell: PoolCell,
    champion: Champion,
    status: ChampionTileStatus,
  ) => boolean
  onRemoveChampion: (cell: PoolCell, championId: string) => void
}

interface ActiveSheetDrag {
  pointerId: number
  startY: number
  isDragging: boolean
  lastOffset: number
  samples: SheetPointerSample[]
}

const EXPANDED_MEDIA_QUERY = '(min-width: 52.5rem)'
const REDUCED_MOTION_MEDIA_QUERY = '(prefers-reduced-motion: reduce)'
const VELOCITY_WINDOW_MS = 100
const TRANSITION_FALLBACK_MS = 260

function isSideSheetViewport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(EXPANDED_MEDIA_QUERY).matches
  )
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_MEDIA_QUERY).matches
  )
}

function PoolCellSheetContent({
  cell,
  titleId,
  teamNames,
  championIds,
  count,
  champions,
  championsById,
  lockedIds,
  lockGameMap,
  scoutingContext,
  scoutingFilter,
  dataLoadProps,
  onScoutingWindowChange,
  onScoutingCurrentRosterChange,
  initialRoleScope,
  initialSortMode,
  initialChangeOpen,
  initialStatsInfoOpen,
  onRequestClose,
  onAddChampion,
  onRemoveChampion,
}: PoolCellSheetContentProps) {
  const [query, setQuery] = useState('')
  const [selectedClass, setSelectedClass] = useState<ChampionClass | null>(null)
  const [roleScope, setRoleScope] = useState<PickerRoleScope>(initialRoleScope)
  const [sortMode, setSortMode] = useState<PickerSortMode>(initialSortMode)
  const [changeOpen, setChangeOpen] = useState<boolean>(initialChangeOpen)
  const [statsInfoOpen, setStatsInfoOpen] =
    useState<boolean>(initialStatsInfoOpen)
  const classFilterLabelId = useId()
  const changeControlsId = useId()
  const statsInfoId = useId()
  const playedHeadingId = useId()
  const unplayedHeadingId = useId()
  const statsInfoContainerRef = useRef<HTMLDivElement | null>(null)
  const activeDragRef = useRef<ActiveSheetDrag | null>(null)
  const dialogElRef = useRef<HTMLDialogElement | null>(null)
  const isDismissingRef = useRef(false)
  const cleanupTransitionRef = useRef<(() => void) | null>(null)

  const clearPendingTransition = useCallback(() => {
    cleanupTransitionRef.current?.()
    cleanupTransitionRef.current = null
  }, [])

  useEffect(() => {
    if (!statsInfoOpen) {
      return
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') {
        return
      }
      const next = reduceInfoToggletip(true, {
        type: 'keyDown',
        key: event.key,
      })
      if (!next.open) {
        event.preventDefault()
        event.stopPropagation()
        setStatsInfoOpen(false)
        if (next.shouldRestoreFocus) {
          statsInfoContainerRef.current
            ?.querySelector<HTMLButtonElement>('button[aria-expanded]')
            ?.focus()
        }
      }
    }

    function handlePointerDown(event: globalThis.PointerEvent) {
      const container = statsInfoContainerRef.current
      if (
        container !== null &&
        event.target instanceof Node &&
        !container.contains(event.target)
      ) {
        const next = reduceInfoToggletip(true, { type: 'outsidePointer' })
        setStatsInfoOpen(next.open)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [statsInfoOpen])

  useEffect(() => {
    return () => {
      clearPendingTransition()
      const dialog = dialogElRef.current
      if (dialog) {
        dialog.style.animation = ''
        dialog.style.transition = ''
        dialog.style.transform = ''
      }
    }
  }, [clearPendingTransition])

  const teamName = teamNames[cell.team]
  const prioMeta = getPrioRowMeta(cell.prio)
  const titleText = formatPoolSheetTitle(teamName, cell.role, cell.prio)
  const countText = formatPoolCountText(count)

  const cellChampionIds = useMemo(() => new Set(championIds), [championIds])

  const visibleEntries = useMemo(
    () =>
      championIds.flatMap((championId) => {
        const champion = championsById.get(championId)
        return champion === undefined ? [] : [{ championId, champion }]
      }),
    [championIds, championsById],
  )

  const filteredChampions = useMemo(
    () => filterByClass(filterChampions(champions, query), selectedClass),
    [champions, query, selectedClass],
  )

  const teamResolution = scoutingContext?.teams[cell.team] ?? {
    status: 'unlinked' as const,
  }
  const isLinked = teamResolution.status === 'ready'
  const canFilterRoster =
    teamResolution.status === 'ready' &&
    teamResolution.startingPlayerIds.length >= MIN_SHARED_STARTING_PLAYERS
  const effectiveWindow =
    scoutingContext !== null
      ? resolveEffectiveScoutingWindow(
          scoutingFilter.window,
          scoutingContext.windowMode,
        )
      : 'all'
  const windowOptions =
    scoutingContext?.windowMode === 'patch'
      ? PATCH_WINDOW_OPTIONS
      : DATE_WINDOW_OPTIONS

  const teamTendencies = useMemo(
    () =>
      scoutingContext !== null && isLinked
        ? buildPickerTeamTendencies(
            scoutingContext,
            cell.team,
            scoutingFilter,
            roleScope,
            cell.role,
            championsById,
          )
        : null,
    [
      scoutingContext,
      isLinked,
      cell.team,
      cell.role,
      scoutingFilter,
      roleScope,
      championsById,
    ],
  )

  const sortedPickerEntries = useMemo(
    () =>
      teamTendencies !== null
        ? sortPickerChampions(filteredChampions, teamTendencies, sortMode)
        : null,
    [filteredChampions, teamTendencies, sortMode],
  )
  const groupedPickerEntries = useMemo(
    () =>
      sortedPickerEntries !== null
        ? splitPickerChampionEntries(sortedPickerEntries)
        : null,
    [sortedPickerEntries],
  )

  const statsSummarySegments =
    scoutingContext !== null
      ? formatPickerStatsSummarySegments({
          window: scoutingFilter.window,
          windowMode: scoutingContext.windowMode,
          currentRosterActive:
            canFilterRoster && scoutingFilter.currentRosterOnly,
          roleScope,
          cellRole: cell.role,
        })
      : null

  function renderPickerStatRow({ champion, stat, delta }: PickerChampionEntry) {
    const isAdded = cellChampionIds.has(champion.id)
    const tileStatus: ChampionTileStatus = isAdded
      ? { kind: 'added', team: cell.team }
      : { kind: 'available' }
    const lockedGameNumber = lockGameMap.get(champion.id)
    const isLocked = lockedGameNumber !== undefined

    return (
      <li key={champion.id} data-picker-stat-row="">
        <button
          type="button"
          onClick={() => handleTileClick(champion, tileStatus)}
          className="state-layer focus-ring-inset flex min-h-12 w-full cursor-pointer items-center gap-2.5 px-1.5 py-2 text-left"
        >
          <img
            src={champion.iconUrl}
            alt=""
            aria-hidden="true"
            loading="lazy"
            width={28}
            height={28}
            className={`h-7 w-7 shrink-0 rounded-extra-small border border-outline-variant bg-surface-container-high object-cover ${
              isLocked ? 'opacity-65' : ''
            }`}
          />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span
                className={`truncate text-body-medium font-medium ${
                  isLocked ? 'text-on-surface-variant' : 'text-on-surface'
                }`}
              >
                {champion.name}
              </span>
              {isAdded && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-small bg-secondary-container px-1.5 py-0.5 text-label-small text-on-secondary-container">
                  <Icon name="check" size={12} />
                  <span>Added</span>
                </span>
              )}
              {isLocked && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-small border border-outline-variant bg-surface-container-high px-1.5 py-0.5 text-label-small text-on-surface-variant">
                  <Icon name="lock" size={12} />
                  <span>Locked · G{lockedGameNumber}</span>
                </span>
              )}
            </span>

            {stat !== null && (
              <span className="mt-0.5 block text-label-small tabular-nums text-on-surface-variant">
                <span aria-hidden="true">
                  {stat.games} {stat.games === 1 ? 'game' : 'games'}
                  {' · '}
                  {formatTendencyRecord(stat.games, stat.wins)}
                  {delta !== null && (
                    <>
                      {' · '}
                      <span className={getDeltaColorClass(delta)}>
                        {formatPickerDeltaDisplay(delta)}
                      </span>
                    </>
                  )}
                </span>
                <span className="sr-only">
                  {formatPickerStatsSrText(stat, delta)}
                </span>
              </span>
            )}
          </span>
        </button>
      </li>
    )
  }

  const trimmedQuery = query.trim()
  const emptyStateMessage =
    trimmedQuery.length === 0
      ? 'No champions match the selected filters.'
      : selectedClass === null
        ? `No champions match “${trimmedQuery}”. Try a different name.`
        : `No champions match “${trimmedQuery}” with the selected filters.`

  function handleTileClick(champion: Champion, status: ChampionTileStatus) {
    const added = onAddChampion(cell, champion, status)
    if (added) {
      setQuery('')
    }
  }

  function animateDialogTransform(
    dialog: HTMLDialogElement,
    targetTransform: string,
    transitionValue: string,
    onDone: () => void,
  ) {
    clearPendingTransition()
    let finished = false

    const finish = () => {
      if (finished) return
      finished = true
      dialog.removeEventListener('transitionend', handleTransitionEnd)
      window.clearTimeout(fallbackTimer)
      cleanupTransitionRef.current = null
      onDone()
    }

    const handleTransitionEnd = (event: TransitionEvent) => {
      if (event.target === dialog && event.propertyName === 'transform') {
        finish()
      }
    }

    dialog.style.transition = transitionValue
    void dialog.offsetHeight
    dialog.addEventListener('transitionend', handleTransitionEnd)
    const fallbackTimer = window.setTimeout(finish, TRANSITION_FALLBACK_MS)
    cleanupTransitionRef.current = () => {
      finished = true
      dialog.removeEventListener('transitionend', handleTransitionEnd)
      window.clearTimeout(fallbackTimer)
    }
    dialog.style.transform = targetTransform
  }

  function handleHeaderPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (
      !event.isPrimary ||
      (event.pointerType === 'mouse' && event.button !== 0) ||
      isDismissingRef.current ||
      isSideSheetViewport()
    ) {
      return
    }

    if (
      event.target instanceof Element &&
      event.target.closest('button, a, input, select, textarea') !== null
    ) {
      return
    }

    activeDragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      isDragging: false,
      lastOffset: 0,
      samples: [{ y: event.clientY, timeMs: event.timeStamp }],
    }
  }

  function handleHeaderPointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = activeDragRef.current
    if (drag === null || drag.pointerId !== event.pointerId) {
      return
    }

    const rawDeltaY = event.clientY - drag.startY
    if (!drag.isDragging) {
      if (!shouldStartSheetDrag(rawDeltaY)) {
        return
      }
      const dialog = event.currentTarget.closest('dialog')
      if (!dialog) {
        activeDragRef.current = null
        return
      }
      clearPendingTransition()
      drag.isDragging = true
      dialogElRef.current = dialog
      dialog.style.animation = 'none'
      dialog.style.transition = 'none'
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // Ignore if pointer capture is unavailable on synthetic events.
      }
    }

    const dialog = dialogElRef.current
    if (!dialog) {
      return
    }

    const nextSamples = [
      ...drag.samples,
      { y: event.clientY, timeMs: event.timeStamp },
    ]
    const cutoff = event.timeStamp - VELOCITY_WINDOW_MS
    let startIndex = 0
    while (
      startIndex < nextSamples.length - 2 &&
      (nextSamples[startIndex]?.timeMs ?? 0) < cutoff
    ) {
      startIndex += 1
    }
    drag.samples = nextSamples.slice(startIndex)

    const offset = clampSheetDragOffset(rawDeltaY)
    drag.lastOffset = offset
    dialog.style.transform = `translateY(${offset}px)`
  }

  function finishHeaderDrag(
    event: PointerEvent<HTMLDivElement>,
    canceled: boolean,
  ) {
    const drag = activeDragRef.current
    if (drag === null || drag.pointerId !== event.pointerId) {
      return
    }

    activeDragRef.current = null
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
    } catch {
      // Ignore if pointer capture was not active.
    }

    if (!drag.isDragging) {
      return
    }

    const dialog = dialogElRef.current
    if (!dialog) {
      return
    }

    const velocity = canceled ? 0 : computeSwipeVelocityPxPerMs(drag.samples)
    const sheetHeight = dialog.getBoundingClientRect().height
    const decision = canceled
      ? 'snap-back'
      : decideSheetRelease({
          distancePx: drag.lastOffset,
          velocityPxPerMs: velocity,
          sheetHeightPx: sheetHeight,
        })
    const instant = prefersReducedMotion()

    if (decision === 'dismiss') {
      isDismissingRef.current = true
      const completeDismiss = () => {
        dialog.style.animation = ''
        dialog.style.transition = ''
        dialog.style.transform = ''
        onRequestClose()
      }

      if (instant) {
        completeDismiss()
        return
      }

      animateDialogTransform(
        dialog,
        'translateY(100%)',
        'transform var(--duration-short4) var(--ease-emphasized-accelerate)',
        completeDismiss,
      )
      return
    }

    if (instant || drag.lastOffset === 0) {
      dialog.style.transition = ''
      dialog.style.transform = ''
      return
    }

    animateDialogTransform(
      dialog,
      'translateY(0px)',
      'transform var(--duration-short4) var(--ease-emphasized-decelerate)',
      () => {
        dialog.style.transition = ''
        dialog.style.transform = ''
      },
    )
  }

  return (
    <div className="flex max-h-[92dvh] flex-col expanded:h-dvh expanded:max-h-dvh">
      <div className="shrink-0 border-b border-outline-variant">
        <div
          data-sheet-drag-zone=""
          onPointerDown={handleHeaderPointerDown}
          onPointerMove={handleHeaderPointerMove}
          onPointerUp={(event) => finishHeaderDrag(event, false)}
          onPointerCancel={(event) => finishHeaderDrag(event, true)}
          className="touch-none select-none expanded:touch-auto expanded:select-auto"
        >
          <div
            aria-hidden="true"
            className="flex justify-center pt-3 pb-2 expanded:hidden"
          >
            <span className="h-1 w-8 rounded-full bg-on-surface-variant/40" />
          </div>

          <div className="flex items-start justify-between gap-3 px-4 pb-2.5 medium:px-6 expanded:pt-6">
            <div className="flex min-w-0 items-start gap-3">
              <span className={prioMeta.circleClasses} aria-hidden="true">
                <Icon name={prioMeta.icon} size={18} />
              </span>
              <div className="min-w-0">
                <h2
                  id={titleId}
                  tabIndex={-1}
                  data-sheet-title=""
                  className="focus-ring rounded-extra-small text-title-medium text-on-surface"
                >
                  {titleText}
                </h2>
                {countText !== null && (
                  <p className="mt-0.5 text-label-medium tabular-nums text-on-surface-variant">
                    {countText}
                  </p>
                )}
              </div>
            </div>

            <Button
              variant="text"
              className="shrink-0"
              onClick={() => onRequestClose()}
            >
              Done
            </Button>
          </div>
        </div>
      </div>

      <div
        data-sheet-grid-scroller=""
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 medium:px-6"
      >
        <div className="border-b border-outline-variant py-2">
          {visibleEntries.length === 0 ? (
            <p className="text-body-small text-on-surface-variant">
              No champions yet. Add some below.
            </p>
          ) : (
            <ul className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto overscroll-contain">
              {visibleEntries.map(({ championId, champion }) => (
                <PoolEntry
                  key={championId}
                  champion={champion}
                  teamName={teamName}
                  role={cell.role}
                  prio={cell.prio}
                  isLocked={lockedIds.has(championId)}
                  lockedGameNumber={lockGameMap.get(championId)}
                  onRemove={() => onRemoveChampion(cell, championId)}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-1.5 pt-2 pb-0.5">
          <TextField
            type="search"
            label="Search champions"
            leadingIcon="search"
            clearable
            value={query}
            onChange={setQuery}
            className="min-w-0 w-full"
          />
          <div className="flex flex-col">
            <span
              id={classFilterLabelId}
              className="text-label-medium text-on-surface-variant"
            >
              Class
            </span>
            <HorizontalScrollFadeRow
              ariaLabelledBy={classFilterLabelId}
              fadeTone="surface-container-low"
              wrapperClassName="-mx-4 medium:-mx-6"
              scrollerTestAttr="data-class-filter-row"
              scrollerClassName="scrollbar-none flex flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain px-4 py-2 scroll-px-4 snap-x snap-proximity medium:px-6 medium:scroll-px-6"
              recheckKey={selectedClass ?? 'all'}
              onFocus={(event) => {
                if (event.target instanceof HTMLElement) {
                  event.target.scrollIntoView({
                    block: 'nearest',
                    inline: 'nearest',
                  })
                }
              }}
            >
              {CLASS_FILTER_OPTIONS.map((option) => (
                <FilterChip
                  key={option.label}
                  selected={selectedClass === option.value}
                  onClick={() => setSelectedClass(option.value)}
                  className="snap-start"
                >
                  {option.label}
                </FilterChip>
              ))}
            </HorizontalScrollFadeRow>
          </div>

          {teamResolution.status === 'no-data' && (
            <div className="border-t border-outline-variant pt-2 pb-1">
              {dataLoadProps !== undefined ? (
                <ScoutingDataLoadNotice {...dataLoadProps} compact />
              ) : (
                <p className="rounded-medium border border-outline-variant bg-surface-container p-2.5 text-body-small text-on-surface-variant">
                  Load data to see scouting
                </p>
              )}
            </div>
          )}

          {teamResolution.status === 'not-found' && (
            <div className="border-t border-outline-variant pt-2 pb-1">
              <p className="rounded-medium border border-outline-variant bg-surface-container p-2.5 text-body-small text-on-surface-variant">
                Linked team not found in the loaded data
              </p>
            </div>
          )}

          {isLinked && statsSummarySegments !== null && (
            <div className="space-y-1 border-t border-outline-variant pt-1 pb-0.5">
              <div ref={statsInfoContainerRef} className="space-y-1.5">
                <div
                  data-picker-summary-row=""
                  className="flex flex-nowrap items-center justify-between gap-2"
                >
                  <p
                    data-picker-summary-text=""
                    className="min-w-0 flex-1 text-label-medium text-on-surface-variant"
                  >
                    {statsSummarySegments.map((segment, index) => (
                      <span key={segment.text}>
                        {index > 0 && ' · '}
                        {segment.srText !== undefined ? (
                          <>
                            <span aria-hidden="true">{segment.text}</span>
                            <span className="sr-only">{segment.srText}</span>
                          </>
                        ) : (
                          segment.text
                        )}
                      </span>
                    ))}
                  </p>
                  <div
                    data-picker-summary-actions=""
                    className="flex shrink-0 items-center gap-0.5"
                  >
                    <Button
                      variant="text"
                      aria-expanded={changeOpen}
                      aria-controls={changeControlsId}
                      onClick={() => setChangeOpen((current) => !current)}
                    >
                      Change
                    </Button>
                    <IconButton
                      icon="info"
                      size="compact"
                      label="About stats"
                      aria-expanded={statsInfoOpen}
                      aria-controls={statsInfoId}
                      onClick={() =>
                        setStatsInfoOpen(
                          (current) =>
                            reduceInfoToggletip(current, { type: 'toggle' })
                              .open,
                        )
                      }
                    />
                  </div>
                </div>

                {statsInfoOpen && (
                  <div
                    id={statsInfoId}
                    role="region"
                    aria-label="About stats"
                    className="rounded-medium border border-outline bg-surface-container-high p-3 text-body-small text-on-surface-variant shadow-level-2"
                  >
                    pts: win rate points compared with this team&apos;s overall
                    win rate.
                  </div>
                )}
              </div>

              {changeOpen && (
                <div
                  id={changeControlsId}
                  className="space-y-1.5 rounded-small border border-outline-variant bg-surface-container px-2.5 py-1.5"
                >
                  <div
                    role="group"
                    aria-label="Window"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {windowOptions.map((option) => (
                      <FilterChip
                        key={option.value}
                        selected={effectiveWindow === option.value}
                        ariaLabel={option.ariaLabel}
                        onClick={() => onScoutingWindowChange?.(option.value)}
                      >
                        {option.label}
                      </FilterChip>
                    ))}
                  </div>
                  {canFilterRoster && (
                    <div
                      role="group"
                      aria-label="Roster"
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      <FilterChip
                        selected={scoutingFilter.currentRosterOnly}
                        onClick={() =>
                          onScoutingCurrentRosterChange?.(
                            !scoutingFilter.currentRosterOnly,
                          )
                        }
                      >
                        Current roster only
                      </FilterChip>
                    </div>
                  )}
                  <div
                    role="group"
                    aria-label="Role scope"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <FilterChip
                      selected={roleScope === 'cell-role'}
                      onClick={() => setRoleScope('cell-role')}
                    >
                      This role
                    </FilterChip>
                    <FilterChip
                      selected={roleScope === 'all-roles'}
                      onClick={() => setRoleScope('all-roles')}
                    >
                      All roles
                    </FilterChip>
                  </div>
                </div>
              )}

              <div
                role="group"
                aria-label="Sort champions"
                className="flex flex-wrap items-center gap-1.5"
              >
                {PICKER_SORT_OPTIONS.map((option) => (
                  <FilterChip
                    key={option.value}
                    selected={sortMode === option.value}
                    onClick={() => setSortMode(option.value)}
                  >
                    {option.label}
                  </FilterChip>
                ))}
              </div>
            </div>
          )}
        </div>
        {filteredChampions.length === 0 ? (
          <p className="rounded-medium bg-surface-container px-4 py-8 text-center text-body-medium text-on-surface-variant">
            {emptyStateMessage}
          </p>
        ) : groupedPickerEntries !== null ? (
          <div aria-label="Pool champion picker" className="space-y-4">
            {groupedPickerEntries.played.length > 0 && (
              <section
                aria-labelledby={playedHeadingId}
                data-picker-group="played"
              >
                <h3
                  id={playedHeadingId}
                  className="pt-1 pb-1 text-label-small text-on-surface-variant"
                >
                  {formatPlayedGroupHeading(roleScope, cell.role)}
                </h3>
                <ul className="divide-y divide-outline-variant">
                  {groupedPickerEntries.played.map(renderPickerStatRow)}
                </ul>
              </section>
            )}

            {groupedPickerEntries.unplayed.length > 0 && (
              <section
                aria-labelledby={unplayedHeadingId}
                data-picker-group="unplayed"
              >
                <h3
                  id={unplayedHeadingId}
                  className="pt-1 pb-1 text-label-small text-on-surface-variant"
                >
                  {formatUnplayedGroupHeading(roleScope, cell.role)}
                </h3>
                <ul className="divide-y divide-outline-variant">
                  {groupedPickerEntries.unplayed.map(renderPickerStatRow)}
                </ul>
              </section>
            )}
          </div>
        ) : (
          <section aria-label="Pool champion picker">
            <ul className={CHAMPION_GRID_LIST_CLASSES}>
              {filteredChampions.map((champion) => {
                const tileStatus: ChampionTileStatus = cellChampionIds.has(
                  champion.id,
                )
                  ? { kind: 'added', team: cell.team }
                  : { kind: 'available' }

                return (
                  <ChampionTile
                    key={champion.id}
                    champion={champion}
                    status={tileStatus}
                    selectedTeam={cell.team}
                    teamNames={teamNames}
                    lockedGameNumber={lockGameMap.get(champion.id)}
                    unselectedTargetLabel="cell"
                    onClick={(clickedChampion, status) =>
                      handleTileClick(clickedChampion, status)
                    }
                  />
                )
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}

export function PoolCellSheet({
  cell,
  triggerElement,
  teamNames,
  championIds,
  count,
  champions,
  championsById,
  lockedIds,
  lockGameMap,
  scoutingContext = null,
  scoutingFilter = DEFAULT_SCOUTING_FILTER,
  dataLoadProps,
  onScoutingWindowChange,
  onScoutingCurrentRosterChange,
  initialRoleScope = 'cell-role',
  initialSortMode = 'most-played',
  initialChangeOpen = false,
  initialStatsInfoOpen = false,
  onClose,
  onMissingTriggerFocus,
  onAddChampion,
  onRemoveChampion,
}: PoolCellSheetProps) {
  const titleId = useId()
  const closeDialogRef = useRef<(() => void) | null>(null)

  const getInitialFocusTarget = useCallback((dialog: HTMLDialogElement) => {
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches

    const focusKind = getPoolSheetInitialFocus(isCoarsePointer)
    if (focusKind === 'title') {
      return dialog.querySelector<HTMLElement>('[data-sheet-title]')
    }
    return dialog.querySelector<HTMLElement>('input[type="search"]')
  }, [])

  const cellKey =
    cell === null ? 'closed' : `${cell.team}:${cell.role}:${cell.prio}`

  return (
    <DialogShell
      open={cell !== null}
      ariaLabelledBy={titleId}
      className={SHEET_DIALOG_CLASSES}
      closeOnBackdropClick
      triggerElement={triggerElement}
      getInitialFocusTarget={getInitialFocusTarget}
      onClose={onClose}
      onMissingTriggerFocus={onMissingTriggerFocus}
      closeDialogRef={closeDialogRef}
    >
      {cell !== null && (
        <PoolCellSheetContent
          key={cellKey}
          cell={cell}
          titleId={titleId}
          teamNames={teamNames}
          championIds={championIds}
          count={count}
          champions={champions}
          championsById={championsById}
          lockedIds={lockedIds}
          lockGameMap={lockGameMap}
          scoutingContext={scoutingContext}
          scoutingFilter={scoutingFilter}
          dataLoadProps={dataLoadProps}
          onScoutingWindowChange={onScoutingWindowChange}
          onScoutingCurrentRosterChange={onScoutingCurrentRosterChange}
          initialRoleScope={initialRoleScope}
          initialSortMode={initialSortMode}
          initialChangeOpen={initialChangeOpen}
          initialStatsInfoOpen={initialStatsInfoOpen}
          onRequestClose={() => closeDialogRef.current?.()}
          onAddChampion={onAddChampion}
          onRemoveChampion={onRemoveChampion}
        />
      )}
    </DialogShell>
  )
}
