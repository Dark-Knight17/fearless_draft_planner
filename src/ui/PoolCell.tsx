import type { Champion } from '../data/championParser'
import { PoolEntry } from './PoolEntry'
import type { PoolCell as PoolCellTarget, PoolCellCount } from './poolBoard'
import { getPoolCellPresentation } from './poolMatrixClasses'
import { formatPoolCellAriaLabel, formatPoolCountText } from './poolSheet'

export interface PoolCellProps {
  cell: PoolCellTarget
  teamName: string
  championIds: readonly string[]
  count: PoolCellCount
  lockedIds: ReadonlySet<string>
  lockGameMap: ReadonlyMap<string, number>
  championsById: ReadonlyMap<string, Champion>
  onOpenCell: (cell: PoolCellTarget, triggerElement: HTMLElement | null) => void
  onRemoveChampion: (cell: PoolCellTarget, championId: string) => void
}

export function PoolCell({
  cell,
  teamName,
  championIds,
  count,
  lockedIds,
  lockGameMap,
  championsById,
  onOpenCell,
  onRemoveChampion,
}: PoolCellProps) {
  const presentation = getPoolCellPresentation()
  const cellAriaLabel = formatPoolCellAriaLabel(
    teamName,
    cell.role,
    cell.prio,
    count,
  )
  const visibleEntries = championIds.flatMap((championId) => {
    const champion = championsById.get(championId)
    return champion === undefined ? [] : [{ championId, champion }]
  })

  return (
    <div className="isolate grid h-full min-h-32">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={cellAriaLabel}
        onClick={(event) => onOpenCell(cell, event.currentTarget)}
        className={presentation.buttonClasses}
      />

      <div className={presentation.contentClasses}>
        <div className="flex items-center justify-end">
          <span className={presentation.countClasses}>
            {formatPoolCountText(count)}
          </span>
        </div>

        {visibleEntries.length === 0 ? (
          <p className={presentation.emptyHintClasses}>Add champions</p>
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
