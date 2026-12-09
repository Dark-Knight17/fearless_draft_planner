import { useCallback, useId, useMemo, useRef, useState } from 'react'
import type { Champion } from '../data/championParser'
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
import { Icon } from './Icon'
import { PoolEntry } from './PoolEntry'
import { TextField } from './TextField'
import type { PoolCell, PoolCellCount } from './poolBoard'
import { getPrioRowMeta } from './poolMatrixClasses'
import {
  formatPoolCountText,
  formatPoolSheetTitle,
  getPoolSheetInitialFocus,
} from './poolSheet'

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
  'sheet-shell fixed inset-x-0 bottom-0 top-auto m-0 mx-auto w-full max-w-[640px] max-h-[90dvh] overflow-hidden overscroll-contain rounded-t-extra-large border-0 border-t border-outline-variant bg-surface-container-low p-0 text-on-surface shadow-level-1 backdrop:bg-scrim/32 expanded:inset-y-0 expanded:right-0 expanded:left-auto expanded:mx-0 expanded:mt-0 expanded:h-dvh expanded:max-h-dvh expanded:w-[400px] expanded:max-w-[400px] expanded:rounded-none expanded:rounded-l-large expanded:border-t-0 expanded:border-l expanded:border-outline/50'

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
  onRequestClose: () => void
  onAddChampion: (
    cell: PoolCell,
    champion: Champion,
    status: ChampionTileStatus,
  ) => boolean
  onRemoveChampion: (cell: PoolCell, championId: string) => void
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
  onRequestClose,
  onAddChampion,
  onRemoveChampion,
}: PoolCellSheetContentProps) {
  const [query, setQuery] = useState('')
  const [selectedClass, setSelectedClass] = useState<ChampionClass | null>(null)
  const classFilterLabelId = useId()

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

  return (
    <div className="flex max-h-[90dvh] flex-col expanded:h-dvh expanded:max-h-dvh">
      <div className="shrink-0">
        <div
          aria-hidden="true"
          className="flex justify-center pt-[22px] pb-3 expanded:hidden"
        >
          <span className="h-1 w-8 rounded-full bg-on-surface-variant/40" />
        </div>

        <div className="flex items-start justify-between gap-3 px-4 pb-3 medium:px-6 expanded:pt-6">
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
              <p className="mt-0.5 text-label-medium tabular-nums text-on-surface-variant">
                {countText}
              </p>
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

        <div className="border-b border-outline-variant px-4 pb-3 medium:px-6">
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

        <div className="flex flex-col gap-2 px-4 pt-3 pb-1 medium:px-6">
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
            <div
              role="group"
              aria-labelledby={classFilterLabelId}
              data-class-filter-row=""
              onFocus={(event) => {
                if (event.target instanceof HTMLElement) {
                  event.target.scrollIntoView({
                    block: 'nearest',
                    inline: 'nearest',
                  })
                }
              }}
              className="scrollbar-none -mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain px-4 py-2 scroll-px-4 snap-x snap-proximity medium:-mx-6 medium:px-6 medium:scroll-px-6"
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
            </div>
          </div>
        </div>
      </div>

      <div
        data-sheet-grid-scroller=""
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 medium:px-6"
      >
        {filteredChampions.length === 0 ? (
          <p className="rounded-medium bg-surface-container px-4 py-8 text-center text-body-medium text-on-surface-variant">
            {emptyStateMessage}
          </p>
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
          onRequestClose={() => closeDialogRef.current?.()}
          onAddChampion={onAddChampion}
          onRemoveChampion={onRemoveChampion}
        />
      )}
    </DialogShell>
  )
}
