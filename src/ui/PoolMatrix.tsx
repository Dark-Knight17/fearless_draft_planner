import { useEffect, useId, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { Card } from './Card'
import { ConnectedButtonGroup } from './ConnectedButtonGroup'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { PoolCell } from './PoolCell'
import { PoolRoleTabs } from './PoolRoleTabs'
import { PRIO_LEVELS, ROLES, getPoolSummary } from './poolBoard'
import type { PoolCell as PoolCellTarget, PoolState } from './poolBoard'
import { getPrioRowMeta } from './poolMatrixClasses'
import { reduceInfoToggletip } from './teamTendenciesUi'

export interface PoolMatrixProps {
  activeTeam: Team
  teamNames: Record<Team, string>
  poolState: PoolState
  lockedIds: ReadonlySet<string>
  lockGameMap: ReadonlyMap<string, number>
  knownChampionIds: ReadonlySet<string>
  championsById: ReadonlyMap<string, Champion>
  hasLinkedOpponent?: boolean
  opponentGamesByChampionId?: ReadonlyMap<string, number>
  initialOpponentInfoOpen?: boolean
  headingRef?: RefObject<HTMLHeadingElement | null>
  onSelectTeam: (team: Team) => void
  onOpenCell: (cell: PoolCellTarget, triggerElement: HTMLElement | null) => void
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
  hasLinkedOpponent = false,
  opponentGamesByChampionId,
  initialOpponentInfoOpen = false,
  headingRef,
  onSelectTeam,
  onOpenCell,
  onRemoveChampion,
}: PoolMatrixProps) {
  const teamGroupName = useId()
  const opponentInfoId = useId()
  const opponentInfoContainerRef = useRef<HTMLDivElement | null>(null)
  const [opponentInfoOpen, setOpponentInfoOpen] = useState(
    initialOpponentInfoOpen,
  )

  useEffect(() => {
    if (!opponentInfoOpen) {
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
        setOpponentInfoOpen(false)
        if (next.shouldRestoreFocus) {
          opponentInfoContainerRef.current
            ?.querySelector<HTMLButtonElement>('button[aria-expanded]')
            ?.focus()
        }
      }
    }

    function handlePointerDown(event: PointerEvent) {
      const container = opponentInfoContainerRef.current
      if (
        container !== null &&
        event.target instanceof Node &&
        !container.contains(event.target)
      ) {
        const next = reduceInfoToggletip(true, { type: 'outsidePointer' })
        setOpponentInfoOpen(next.open)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [opponentInfoOpen])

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
        <div ref={opponentInfoContainerRef} className="space-y-2">
          <div className="flex flex-col gap-3 medium:flex-row medium:items-center medium:justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <h2
                  ref={headingRef}
                  tabIndex={-1}
                  className="focus-ring rounded-extra-small text-title-medium text-on-surface"
                >
                  Role Pool Matrix
                </h2>
                {hasLinkedOpponent && (
                  <IconButton
                    icon="info"
                    size="compact"
                    label="About opponent tags"
                    aria-expanded={opponentInfoOpen}
                    aria-controls={opponentInfoId}
                    onClick={() =>
                      setOpponentInfoOpen(
                        (current) =>
                          reduceInfoToggletip(current, { type: 'toggle' }).open,
                      )
                    }
                  />
                )}
              </div>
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

          {hasLinkedOpponent && opponentInfoOpen && (
            <div
              id={opponentInfoId}
              role="region"
              aria-label="About opponent tags"
              className="rounded-medium border border-outline bg-surface-container-high p-3 text-body-small text-on-surface-variant shadow-level-2"
            >
              Opp 12: the other team picked this champion in 12 games, in any
              role, in the current window.
            </div>
          )}
        </div>

        <PoolRoleTabs
          activeTeam={activeTeam}
          activeTeamName={activeTeamName}
          pools={poolState.pools}
          summary={summary}
          lockedIds={lockedIds}
          lockGameMap={lockGameMap}
          opponentGamesByChampionId={opponentGamesByChampionId}
          championsById={championsById}
          onOpenCell={onOpenCell}
          onRemoveChampion={onRemoveChampion}
        />

        <div className="mt-4 hidden overflow-x-auto pb-1 expanded:block">
          <table className="w-full min-w-[64rem] table-fixed border-collapse">
            <thead>
              <tr>
                <th
                  scope="col"
                  className="w-44 p-1.5 text-left align-bottom"
                >
                  <span className="block px-2 py-1.5 text-label-medium text-on-surface-variant">
                    Priority \ Role
                  </span>
                </th>
                {ROLES.map((role) => {
                  const highPrioStatus = summary.highPrioStatus[role]

                  return (
                    <th
                      key={role}
                      scope="col"
                      className="p-1.5 text-left align-top"
                    >
                      <div className="flex flex-col gap-1.5 px-2 py-1.5">
                        <span className="text-title-small text-on-surface">
                          {role}
                        </span>

                        {highPrioStatus === 'not-set' && (
                          <span className="text-label-small text-on-surface-variant">
                            Not set yet
                          </span>
                        )}

                        {highPrioStatus === 'depleted' && (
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
                      className="w-44 p-1.5 text-left align-top"
                    >
                      <div className="flex flex-col items-start gap-1.5 px-2 py-2">
                        <div className="flex items-center gap-2">
                          <span className={rowMeta.circleClasses}>
                            <Icon name={rowMeta.icon} size={18} />
                          </span>
                          <span className="text-label-large text-on-surface">
                            {prio}
                          </span>
                        </div>
                        <span className="text-label-small text-on-surface-variant">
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
                          className="h-px p-1.5 align-top"
                        >
                          <PoolCell
                            cell={cell}
                            teamName={activeTeamName}
                            championIds={championIds}
                            count={count}
                            lockedIds={lockedIds}
                            lockGameMap={lockGameMap}
                            opponentGamesByChampionId={opponentGamesByChampionId}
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
