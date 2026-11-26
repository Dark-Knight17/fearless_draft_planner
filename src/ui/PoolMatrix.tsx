import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import {
  StarFilledIcon,
  StarHalfIcon,
  StarOutlineIcon,
  WarningIcon,
} from './DraftIcons'
import { PoolCell } from './PoolCell'
import {
  PRIO_LEVELS,
  ROLES,
  getPoolSummary,
  isSamePoolCell,
} from './poolBoard'
import type {
  PoolCell as PoolCellTarget,
  PoolState,
  PrioLevel,
} from './poolBoard'

export interface PoolMatrixProps {
  activeTeam: Team
  teamNames: Record<Team, string>
  poolState: PoolState
  lockedIds: ReadonlySet<string>
  lockGameMap: ReadonlyMap<string, number>
  knownChampionIds: ReadonlySet<string>
  championsById: ReadonlyMap<string, Champion>
  onSelectTeam: (team: Team) => void
  onSelectCell: (cell: PoolCellTarget | null) => void
  onRemoveChampion: (cell: PoolCellTarget, championId: string) => void
}

function getRowHeaderMeta(prio: PrioLevel) {
  switch (prio) {
    case 'High Prio':
      return {
        badgeClasses: 'border-green-500/40 bg-green-950/35 text-green-300',
        subtitle: 'Primary picks',
        icon: <StarFilledIcon className="h-4 w-4 shrink-0" />,
      }
    case 'Semi Prio':
      return {
        badgeClasses: 'border-yellow-500/40 bg-yellow-950/35 text-yellow-300',
        subtitle: 'Situational options',
        icon: <StarHalfIcon className="h-4 w-4 shrink-0" />,
      }
    case 'Fearless Prio':
      return {
        badgeClasses: 'border-orange-500/40 bg-orange-950/35 text-orange-300',
        subtitle: 'Deep series reserves',
        icon: <StarOutlineIcon className="h-4 w-4 shrink-0" />,
      }
    default: {
      const exhaustiveCheck: never = prio
      return exhaustiveCheck
    }
  }
}

export function PoolMatrix({
  activeTeam,
  teamNames,
  poolState,
  lockedIds,
  lockGameMap,
  knownChampionIds,
  championsById,
  onSelectTeam,
  onSelectCell,
  onRemoveChampion,
}: PoolMatrixProps) {
  const summary = getPoolSummary(
    poolState.pools,
    activeTeam,
    lockedIds,
    knownChampionIds,
  )
  const activeTeamName = teamNames[activeTeam]

  return (
    <section
      aria-label={`${activeTeamName} role pool matrix`}
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-lg shadow-black/20 medium:p-5"
    >
      <div className="flex flex-col gap-3 medium:flex-row medium:items-center medium:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Role Pool Matrix
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Select a role priority cell below, then click champions in the pool
            picker to add them.
          </p>
        </div>

        <div
          role="group"
          aria-label="Select team pool"
          className="inline-flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={activeTeam === 'team1'}
            onClick={() => onSelectTeam('team1')}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none ${
              activeTeam === 'team1'
                ? 'border-emerald-400 bg-emerald-950/45 text-emerald-200 ring-2 ring-emerald-400/60'
                : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:border-emerald-400/50 hover:text-slate-100'
            }`}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400"
            />
            <span>{teamNames.team1}</span>
          </button>

          <button
            type="button"
            aria-pressed={activeTeam === 'team2'}
            onClick={() => onSelectTeam('team2')}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none ${
              activeTeam === 'team2'
                ? 'border-amber-400 bg-amber-950/45 text-amber-200 ring-2 ring-amber-400/60'
                : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:border-amber-400/50 hover:text-slate-100'
            }`}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400"
            />
            <span>{teamNames.team2}</span>
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto pb-1">
        <table className="w-full min-w-[64rem] border-separate border-spacing-2">
          <thead>
            <tr>
              <th
                scope="col"
                className="w-40 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2.5 text-left text-xs font-semibold tracking-wider text-slate-400 uppercase"
              >
                Priority \ Role
              </th>
              {ROLES.map((role) => {
                const noHighPrioLeft = summary.highPrioLeft[role] === 0

                return (
                  <th
                    key={role}
                    scope="col"
                    className="w-1/5 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2.5 text-left align-top"
                  >
                    <div className="flex flex-col gap-1.5">
                      <span className="text-sm font-semibold text-slate-100">
                        {role}
                      </span>

                      {noHighPrioLeft && (
                        <span className="inline-flex w-fit items-center gap-1.5 rounded-md border border-orange-500/45 bg-orange-950/45 px-2 py-0.5 text-[11px] font-semibold text-orange-200">
                          <WarningIcon className="h-3.5 w-3.5 shrink-0 text-orange-300" />
                          <span>No High Prio left</span>
                        </span>
                      )}
                    </div>
                  </th>
                )
              })}
            </tr>
          </thead>

          <tbody>
            {PRIO_LEVELS.map((prio) => {
              const rowMeta = getRowHeaderMeta(prio)

              return (
                <tr key={prio}>
                  <th
                    scope="row"
                    className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-left align-top"
                  >
                    <div className="flex flex-col gap-1.5">
                      <span
                        className={`inline-flex w-fit items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${rowMeta.badgeClasses}`}
                      >
                        {rowMeta.icon}
                        <span>{prio}</span>
                      </span>
                      <span className="text-xs font-normal text-slate-400">
                        {rowMeta.subtitle}
                      </span>
                    </div>
                  </th>

                  {ROLES.map((role) => {
                    const cell: PoolCellTarget = {
                      team: activeTeam,
                      role,
                      prio,
                    }
                    const championIds = poolState.pools[activeTeam][role][prio]
                    const count = summary.cells[role][prio]

                    return (
                      <td key={role} className="align-top">
                        <PoolCell
                          cell={cell}
                          teamName={activeTeamName}
                          championIds={championIds}
                          count={count}
                          isSelected={isSamePoolCell(
                            poolState.selectedCell,
                            cell,
                          )}
                          lockedIds={lockedIds}
                          lockGameMap={lockGameMap}
                          championsById={championsById}
                          onSelectCell={onSelectCell}
                          onRemoveChampion={onRemoveChampion}
                        />
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
