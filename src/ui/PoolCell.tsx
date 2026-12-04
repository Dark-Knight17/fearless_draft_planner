import type { FocusEvent } from 'react'
import type { Champion } from '../data/championParser'
import { PoolEntry } from './PoolEntry'
import type { PoolCell as PoolCellTarget, PoolCellCount } from './poolBoard'
import { getPoolCellPresentation } from './poolMatrixClasses'

function scrollFocusedPoolControlIntoView(event: FocusEvent<HTMLDivElement>) {
  const scrollContainer = event.currentTarget.closest(
    '[data-pool-matrix-scroller]',
  )
  const target = event.target

  if (!(target instanceof HTMLElement) || !scrollContainer) return

  const scrollPaddingLeft = Number.parseFloat(
    getComputedStyle(scrollContainer).scrollPaddingLeft,
  )
  if (scrollPaddingLeft === 0) return

  const scrollRect = scrollContainer.getBoundingClientRect()
  const targetRect = target.getBoundingClientRect()
  const safeLeft = scrollRect.left + scrollPaddingLeft

  if (targetRect.left < safeLeft || targetRect.right > scrollRect.right) {
    target.scrollIntoView({ block: 'nearest', inline: 'start' })
  }
}

export interface PoolCellProps {
  cell: PoolCellTarget
  teamName: string
  championIds: readonly string[]
  count: PoolCellCount
  isSelected: boolean
  lockedIds: ReadonlySet<string>
  lockGameMap: ReadonlyMap<string, number>
  championsById: ReadonlyMap<string, Champion>
  onSelectCell: (cell: PoolCellTarget | null) => void
  onRemoveChampion: (cell: PoolCellTarget, championId: string) => void
}

export function PoolCell({
  cell,
  teamName,
  championIds,
  count,
  isSelected,
  lockedIds,
  lockGameMap,
  championsById,
  onSelectCell,
  onRemoveChampion,
}: PoolCellProps) {
  const presentation = getPoolCellPresentation(cell.prio, isSelected)
  const cellAriaLabel = `${teamName}, ${cell.role}, ${cell.prio}, ${count.left} of ${count.total} left`
  const visibleEntries = championIds.flatMap((championId) => {
    const champion = championsById.get(championId)
    return champion === undefined ? [] : [{ championId, champion }]
  })

  return (
    <div
      className="isolate grid h-full min-h-32"
      onFocus={scrollFocusedPoolControlIntoView}
    >
      <button
        type="button"
        aria-pressed={isSelected}
        aria-label={cellAriaLabel}
        onClick={() => onSelectCell(isSelected ? null : cell)}
        className={presentation.buttonClasses}
      />

      <div className={presentation.contentClasses}>
        <div className="flex items-center justify-end">
          <span className={presentation.countClasses}>
            {count.left} of {count.total} left
          </span>
        </div>

        {visibleEntries.length === 0 ? (
          <p className={presentation.emptyHintClasses}>
            Select, then pick champions
          </p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-1.5">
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
    </div>
  )
}
