import type { Champion } from '../data/championParser'
import {
  CloseIcon,
  LockIcon,
  StarFilledIcon,
  StarHalfIcon,
  StarOutlineIcon,
} from './DraftIcons'
import type {
  PoolCell as PoolCellTarget,
  PoolCellCount,
  PrioLevel,
} from './poolBoard'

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

function renderPrioIcon(prio: PrioLevel, className: string) {
  switch (prio) {
    case 'High Prio':
      return <StarFilledIcon className={className} />
    case 'Semi Prio':
      return <StarHalfIcon className={className} />
    case 'Fearless Prio':
      return <StarOutlineIcon className={className} />
    default: {
      const exhaustiveCheck: never = prio
      return exhaustiveCheck
    }
  }
}

function getPrioChipClasses(prio: PrioLevel): string {
  switch (prio) {
    case 'High Prio':
      return 'border-green-500/35 bg-green-950/35 text-green-300'
    case 'Semi Prio':
      return 'border-yellow-500/35 bg-yellow-950/35 text-yellow-300'
    case 'Fearless Prio':
      return 'border-orange-500/35 bg-orange-950/35 text-orange-300'
    default: {
      const exhaustiveCheck: never = prio
      return exhaustiveCheck
    }
  }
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
  const isTeam1 = cell.team === 'team1'

  let containerStateClasses = isTeam1
    ? 'border-slate-800 bg-slate-950/75 hover:border-emerald-400/60 hover:bg-slate-900/80'
    : 'border-slate-800 bg-slate-950/75 hover:border-amber-400/60 hover:bg-slate-900/80'

  if (isSelected) {
    containerStateClasses = isTeam1
      ? 'border-emerald-400 bg-emerald-950/30 ring-2 ring-emerald-400/70'
      : 'border-amber-400 bg-amber-950/30 ring-2 ring-amber-400/70'
  }

  const cellAriaLabel = `${teamName}, ${cell.role}, ${cell.prio}, ${count.left} of ${count.total} left`
  const visibleEntries = championIds.flatMap((championId) => {
    const champion = championsById.get(championId)
    return champion === undefined ? [] : [{ championId, champion }]
  })

  return (
    <div
      className={`relative flex min-h-36 flex-col rounded-xl border p-2.5 transition ${containerStateClasses}`}
    >
      <button
        type="button"
        aria-pressed={isSelected}
        aria-label={cellAriaLabel}
        onClick={() => onSelectCell(isSelected ? null : cell)}
        className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-0.5 text-left after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
      >
        <span
          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${getPrioChipClasses(cell.prio)}`}
        >
          {renderPrioIcon(cell.prio, 'h-3 w-3 shrink-0')}
          <span>{cell.prio}</span>
        </span>

        <span className="shrink-0 text-xs font-semibold text-slate-200 tabular-nums">
          {count.left} of {count.total} left
        </span>
      </button>

      {visibleEntries.length === 0 ? (
        <p className="pointer-events-none flex flex-1 items-center justify-center px-2 py-4 text-center text-xs text-slate-500">
          Select, then pick champions
        </p>
      ) : (
        <ul className="pointer-events-none relative z-10 mt-2.5 flex flex-wrap gap-2">
          {visibleEntries.map(({ championId, champion }) => {
            const displayName = champion.name
            const isLocked = lockedIds.has(championId)
            const lockedGameNumber = lockGameMap.get(championId)
            const lockedLabel =
              lockedGameNumber !== undefined
                ? `Locked · Game ${lockedGameNumber}`
                : 'Locked'
            const entryTooltip = isLocked
              ? `${displayName} — ${lockedLabel}`
              : displayName

            return (
              <li
                key={championId}
                title={entryTooltip}
                className={`relative flex w-20 flex-col items-center rounded-lg border p-1.5 text-center ${
                  isLocked
                    ? 'border-slate-800/90 bg-slate-950/90'
                    : 'border-slate-700/80 bg-slate-900/95'
                }`}
              >
                <span className="relative inline-flex h-10 w-10 shrink-0">
                  <img
                    src={champion.iconUrl}
                    alt={displayName}
                    loading="lazy"
                    width={40}
                    height={40}
                    className={`h-10 w-10 rounded-md bg-slate-800 object-cover ${
                      isLocked ? 'grayscale brightness-50' : ''
                    }`}
                  />

                  {isLocked && (
                    <span className="absolute inset-0 flex items-center justify-center rounded-md bg-slate-950/55">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-slate-600 bg-slate-900/95 text-slate-200 shadow">
                        <LockIcon className="h-3.5 w-3.5" />
                      </span>
                    </span>
                  )}
                </span>

                <span
                  className={`mt-1 w-full truncate text-[11px] font-medium ${
                    isLocked
                      ? 'text-slate-500 line-through decoration-slate-400'
                      : 'text-slate-100'
                  }`}
                >
                  {displayName}
                </span>

                {isLocked && (
                  <span className="whitespace-nowrap text-[10px] leading-3.5 font-semibold text-slate-400">
                    {lockedLabel}
                  </span>
                )}

                <button
                  type="button"
                  aria-label={`Remove ${displayName} from ${teamName} ${cell.role} ${cell.prio}`}
                  title={`Remove ${displayName}`}
                  onClick={() => onRemoveChampion(cell, championId)}
                  className="pointer-events-auto absolute -top-1.5 -right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-700 bg-slate-950/95 text-slate-300 transition hover:border-slate-400 hover:bg-slate-800 hover:text-slate-50 focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:outline-none"
                >
                  <CloseIcon className="h-3 w-3" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
