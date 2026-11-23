import type { Series } from '../engine/types'
import type { PoolState } from './poolBoard'

export interface PoolsViewProps {
  series: Series
  poolState: PoolState
}

export function PoolsView({ series, poolState }: PoolsViewProps) {
  const activeTeamName =
    poolState.selectedCell === null
      ? `${series.team1Name} & ${series.team2Name}`
      : poolState.selectedCell.team === 'team1'
        ? series.team1Name
        : series.team2Name

  return (
    <section
      aria-label="Role pool board"
      className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
    >
      <h2 className="text-base font-semibold text-slate-100">
        Role Pool Board
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        {activeTeamName} priority pools across Top, Jungle, Mid, Bot, and
        Support.
      </p>
    </section>
  )
}
