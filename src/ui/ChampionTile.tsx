import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { BanIcon, CheckIcon, LockIcon } from './DraftIcons'
import type { ChampionStatus } from './championStatus'

export type ChampionTileStatus =
  | ChampionStatus
  | { kind: 'added'; team: Team }

export interface ChampionTileProps<
  S extends ChampionTileStatus = ChampionTileStatus,
> {
  champion: Champion
  status: S
  selectedTeam: Team | null
  teamNames: Record<Team, string>
  lockedGameNumber?: number
  unselectedTargetLabel?: 'slot' | 'cell'
  onClick: (champion: Champion, status: S) => void
}

function getHoverAccentClasses(selectedTeam: Team | null): string {
  if (selectedTeam === 'team1') {
    return 'cursor-pointer border-slate-800 bg-slate-900/85 hover:border-emerald-400 hover:bg-slate-900 hover:ring-2 hover:ring-emerald-400/70'
  }

  if (selectedTeam === 'team2') {
    return 'cursor-pointer border-slate-800 bg-slate-900/85 hover:border-amber-400 hover:bg-slate-900 hover:ring-2 hover:ring-amber-400/70'
  }

  return 'cursor-default border-slate-900 bg-slate-950/70'
}

export function ChampionTile<
  S extends ChampionTileStatus = ChampionTileStatus,
>({
  champion,
  status,
  selectedTeam,
  teamNames,
  lockedGameNumber,
  unselectedTargetLabel = 'slot',
  onClick,
}: ChampionTileProps<S>) {
  const isUnavailable = status.kind !== 'available'

  let ariaLabel = `${champion.name}, available`
  let tooltip: string | undefined
  let buttonStateClasses = getHoverAccentClasses(selectedTeam)
  let imageStateClasses = ''
  let nameClasses =
    selectedTeam === null ? 'text-slate-400' : 'text-slate-100'
  let statusBadgeText: string | null = null
  let statusBadgeClasses = 'text-slate-500'

  if (status.kind === 'picked') {
    const ownerName = teamNames[status.team]
    ariaLabel = `${champion.name}, picked by ${ownerName} this game`
    tooltip = `Picked by ${ownerName} this game`
    nameClasses = 'text-slate-100'
    statusBadgeText = 'Picked'

    if (status.team === 'team1') {
      buttonStateClasses =
        'cursor-not-allowed border-emerald-500/80 bg-emerald-950/25 ring-2 ring-emerald-500/60'
      statusBadgeClasses = 'text-emerald-300'
    } else {
      buttonStateClasses =
        'cursor-not-allowed border-amber-500/80 bg-amber-950/25 ring-2 ring-amber-500/60'
      statusBadgeClasses = 'text-amber-300'
    }
  } else if (status.kind === 'added') {
    ariaLabel = `${champion.name}, already added to this cell`
    tooltip = 'Already added to this cell'
    nameClasses = 'text-slate-100'
    statusBadgeText = 'Added'

    if (status.team === 'team1') {
      buttonStateClasses =
        'cursor-not-allowed border-emerald-500/80 bg-emerald-950/25 ring-2 ring-emerald-500/60'
      statusBadgeClasses = 'text-emerald-300'
    } else {
      buttonStateClasses =
        'cursor-not-allowed border-amber-500/80 bg-amber-950/25 ring-2 ring-amber-500/60'
      statusBadgeClasses = 'text-amber-300'
    }
  } else if (status.kind === 'banned') {
    const ownerName = teamNames[status.team]
    ariaLabel = `${champion.name}, banned by ${ownerName} this game`
    tooltip = `Banned by ${ownerName} this game`
    buttonStateClasses =
      'cursor-not-allowed border-slate-800 bg-slate-950/85'
    imageStateClasses = 'grayscale contrast-90'
    nameClasses = 'text-slate-400 line-through decoration-slate-400'
    statusBadgeText = 'Banned'
    statusBadgeClasses =
      status.team === 'team1' ? 'text-emerald-300/80' : 'text-amber-300/80'
  } else if (status.kind === 'locked') {
    const lockedReason =
      lockedGameNumber !== undefined
        ? `locked for the rest of the series (picked in Game ${lockedGameNumber})`
        : 'locked for the rest of the series'
    ariaLabel = `${champion.name}, ${lockedReason}`
    tooltip =
      lockedGameNumber !== undefined
        ? `Locked for the rest of the series (picked in Game ${lockedGameNumber})`
        : 'Locked for the rest of the series'
    buttonStateClasses =
      'cursor-not-allowed border-slate-900 bg-slate-950/95'
    imageStateClasses = 'grayscale brightness-50'
    nameClasses = 'text-slate-500'
    statusBadgeText =
      lockedGameNumber !== undefined
        ? `Locked · Game ${lockedGameNumber}`
        : 'Locked'
    statusBadgeClasses = 'text-slate-400'
  } else if (lockedGameNumber !== undefined) {
    statusBadgeText = `Locked · Game ${lockedGameNumber}`
    statusBadgeClasses = 'text-slate-400'
    tooltip = `Locked for the rest of the series (picked in Game ${lockedGameNumber})`
    ariaLabel =
      selectedTeam === null
        ? unselectedTargetLabel === 'cell'
          ? `${champion.name}, locked for the rest of the series (picked in Game ${lockedGameNumber}), select a cell to add`
          : `${champion.name}, locked for the rest of the series (picked in Game ${lockedGameNumber}), select a slot to assign`
        : `${champion.name}, available, locked for the rest of the series (picked in Game ${lockedGameNumber})`
  } else if (selectedTeam === null) {
    ariaLabel =
      unselectedTargetLabel === 'cell'
        ? `${champion.name}, available, select a cell to add`
        : `${champion.name}, available, select a slot to assign`
  }

  return (
    <li>
      <button
        type="button"
        aria-disabled={isUnavailable ? true : undefined}
        aria-label={ariaLabel}
        title={tooltip}
        onClick={() => onClick(champion, status)}
        className={`flex w-full flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none ${buttonStateClasses}`}
      >
        <span className="relative inline-flex h-16 w-16 shrink-0">
          <img
            src={champion.iconUrl}
            alt={champion.name}
            loading="lazy"
            width={64}
            height={64}
            className={`h-16 w-16 rounded-lg bg-slate-800 object-cover transition ${imageStateClasses}`}
          />

          {(status.kind === 'picked' || status.kind === 'added') && (
            <span
              className={`absolute -top-1.5 -right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-950 shadow ${
                status.team === 'team1'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-amber-400 text-slate-950'
              }`}
            >
              <CheckIcon className="h-3 w-3" />
            </span>
          )}

          {status.kind === 'banned' && (
            <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-slate-950/60 text-slate-100">
              <BanIcon className="h-8 w-8" />
            </span>
          )}

          {status.kind === 'locked' && (
            <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-slate-950/55">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-600 bg-slate-900/95 text-slate-200 shadow">
                <LockIcon className="h-4 w-4" />
              </span>
            </span>
          )}
        </span>

        <span className={`w-full truncate text-xs font-medium ${nameClasses}`}>
          {champion.name}
        </span>

        <span
          className={`min-h-4 text-[11px] leading-4 font-semibold ${statusBadgeClasses}`}
        >
          {statusBadgeText ?? ''}
        </span>
      </button>
    </li>
  )
}
