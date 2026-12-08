import { useId } from 'react'
import type { RefObject } from 'react'
import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { Card } from './Card'
import { ConnectedButtonGroup } from './ConnectedButtonGroup'
import { Icon } from './Icon'
import { PoolCell } from './PoolCell'
import { PoolRoleTabs } from './PoolRoleTabs'
import { PRIO_LEVELS, ROLES, getPoolSummary } from './poolBoard'
import type { PoolCell as PoolCellTarget, PoolState } from './poolBoard'
import { getPrioRowMeta } from './poolMatrixClasses'

export interface PoolMatrixProps {
  activeTeam: Team
  teamNames: Record<Team, string>
  poolState: PoolState
  lockedIds: ReadonlySet<string>
  lockGameMap: ReadonlyMap<string, number>
  knownChampionIds: ReadonlySet<string>
  championsById: ReadonlyMap<string, Champion>
  headingRef?: RefObject<HTMLHeadingElement | null>
  onSelectTeam: (team: Team) => void
  onOpenCell: (cell: PoolCellTarget) => void
  onRemoveChampion: (cell: PoolCellTarget, championId: string) => void
}

export function PoolMatrix({
  activeTeam,
  teamNames,
  poolState,
  lockedIds,
  lockGameMap,
  knownChampionIds,
  championsById,
  headingRef,
  onSelectTeam,
  onOpenCell,
  onRemoveChampion,
}: PoolMatrixProps) {
  const teamGroupName = useId()
  const summary = getPoolSummary(
    poolState.pools,
    activeTeam,
    lockedIds,
    knownChampionIds,
  )
  const activeTeamName = teamNames[activeTeam]

  return (
    <Card variant="filled" className="!p-3 medium:!p-4">
      <section aria-label={`${activeTeamName} role pool matrix`}>
        <div className="flex flex-col gap-3 medium:flex-row medium:items-center medium:justify-between">
          <div>
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="focus-ring rounded-extra-small text-title-medium text-on-surface"
            >
              Role Pool Matrix
            </h2>
            <p className="mt-0.5 text-body-small text-on-surface-variant">
              Open a role priority cell to add or manage champions.
            </p>
          </div>

          <ConnectedButtonGroup
            name={teamGroupName}
            ariaLabel="Select team pool"
            options={[
              { value: 'team1', label: teamNames.team1, accent: 'team1' },
              { value: 'team2', label: teamNames.team2, accent: 'team2' },
            ]}
            value={activeTeam}
            onChange={onSelectTeam}
          />
        </div>

        <PoolRoleTabs
          activeTeam={activeTeam}
          activeTeamName={activeTeamName}
          pools={poolState.pools}
          summary={summary}
          lockedIds={lockedIds}
          lockGameMap={lockGameMap}
          championsById={championsById}
          onOpenCell={onOpenCell}
          onRemoveChampion={onRemoveChampion}
        />

        <div
          data-pool-matrix-scroller
          className="isolate -mx-3 mt-4 hidden snap-x snap-proximity overflow-x-auto scroll-pl-[var(--pool-matrix-pinned-width)] pb-1 medium:mx-0 medium:snap-none medium:scroll-pl-0 expanded:block"
        >
          <table className="w-full min-w-[64rem] table-fixed border-collapse">
            <thead>
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 z-10 w-[var(--pool-matrix-pinned-width)] bg-surface-container-highest p-1.5 text-left align-bottom"
                >
                  <span className="sr-only medium:not-sr-only medium:block medium:px-2 medium:py-1.5 text-label-medium text-on-surface-variant">
                    Priority \ Role
                  </span>
                </th>
                {ROLES.map((role) => {
                  const noHighPrioLeft = summary.highPrioLeft[role] === 0

                  return (
                    <th
                      key={role}
                      scope="col"
                      className="min-w-[11rem] snap-start p-1.5 text-left align-top medium:min-w-0"
                    >
                      <div className="flex flex-col gap-1.5 px-2 py-1.5">
                        <span className="text-title-small text-on-surface">
                          {role}
                        </span>

                        {noHighPrioLeft && (
                          <span className="inline-flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-small bg-error-container px-2 py-0.5 text-label-small text-on-error-container">
                            <Icon
                              name="warning"
                              size={14}
                              className="shrink-0"
                            />
                            <span className="min-w-0">No High Prio left</span>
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
                const rowMeta = getPrioRowMeta(prio)

                return (
                  <tr key={prio}>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 w-[var(--pool-matrix-pinned-width)] bg-surface-container-highest p-1.5 text-left align-top"
                    >
                      <div className="flex flex-col items-center gap-1 px-0 py-2 medium:items-start medium:gap-1.5 medium:px-2">
                        <div className="flex flex-col items-center gap-1 medium:flex-row medium:gap-2">
                          <span className={rowMeta.circleClasses}>
                            <Icon name={rowMeta.icon} size={18} />
                          </span>
                          <span
                            className="text-label-small text-on-surface-variant medium:hidden"
                            aria-hidden="true"
                          >
                            {rowMeta.shortLabel}
                          </span>
                          <span className="sr-only text-label-large text-on-surface medium:not-sr-only">
                            {prio}
                          </span>
                        </div>
                        <span className="sr-only text-label-small text-on-surface-variant medium:not-sr-only">
                          {rowMeta.caption}
                        </span>
                      </div>
                    </th>

                    {ROLES.map((role) => {
                      const cell: PoolCellTarget = {
                        team: activeTeam,
                        role,
                        prio,
                      }
                      const championIds =
                        poolState.pools[activeTeam][role][prio]
                      const count = summary.cells[role][prio]

                      return (
                        <td
                          key={role}
                          className="h-px min-w-[11rem] snap-start p-1.5 align-top medium:min-w-0"
                        >
                          <PoolCell
                            cell={cell}
                            teamName={activeTeamName}
                            championIds={championIds}
                            count={count}
                            lockedIds={lockedIds}
                            lockGameMap={lockGameMap}
                            championsById={championsById}
                            onOpenCell={onOpenCell}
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
    </Card>
  )
}
