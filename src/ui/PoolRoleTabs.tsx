import { useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { Button } from './Button'
import { Icon } from './Icon'
import { PoolEntry } from './PoolEntry'
import { PRIO_LEVELS, ROLES } from './poolBoard'
import type {
  PoolCell as PoolCellTarget,
  PoolSummary,
  PoolsByTeam,
  PrioLevel,
  Role,
} from './poolBoard'
import { getPrioRowMeta } from './poolMatrixClasses'
import {
  formatAddChampionsButtonLabel,
  formatPoolCountText,
  getRoleTabAccessibleName,
} from './poolSheet'

export interface PoolRoleTabsProps {
  activeTeam: Team
  activeTeamName: string
  pools: PoolsByTeam
  summary: PoolSummary
  lockedIds: ReadonlySet<string>
  lockGameMap: ReadonlyMap<string, number>
  opponentGamesByChampionId?: ReadonlyMap<string, number>
  championsById: ReadonlyMap<string, Champion>
  initialActiveRole?: Role
  onOpenCell: (cell: PoolCellTarget, triggerElement: HTMLElement | null) => void
  onRemoveChampion: (cell: PoolCellTarget, championId: string) => void
}

export function PoolRoleTabs({
  activeTeam,
  activeTeamName,
  pools,
  summary,
  lockedIds,
  lockGameMap,
  opponentGamesByChampionId,
  championsById,
  initialActiveRole = 'Top',
  onOpenCell,
  onRemoveChampion,
}: PoolRoleTabsProps) {
  const [activeRole, setActiveRole] = useState<Role>(initialActiveRole)
  const baseId = useId()
  const tabRefs = useRef<Partial<Record<Role, HTMLButtonElement | null>>>({})
  const addButtonRefs = useRef<
    Partial<Record<PrioLevel, HTMLButtonElement | null>>
  >({})

  function getTabId(role: Role): string {
    return `${baseId}-tab-${role.toLowerCase()}`
  }

  function getPanelId(role: Role): string {
    return `${baseId}-panel-${role.toLowerCase()}`
  }

  function focusAndSelectRole(role: Role) {
    setActiveRole(role)
    tabRefs.current[role]?.focus()
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    currentRole: Role,
  ) {
    const currentIndex = ROLES.indexOf(currentRole)
    if (currentIndex === -1) {
      return
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault()
      const nextRole = ROLES[(currentIndex + 1) % ROLES.length] ?? 'Top'
      focusAndSelectRole(nextRole)
      return
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      const prevRole =
        ROLES[(currentIndex - 1 + ROLES.length) % ROLES.length] ?? 'Top'
      focusAndSelectRole(prevRole)
      return
    }

    if (event.key === 'Home') {
      event.preventDefault()
      focusAndSelectRole(ROLES[0])
      return
    }

    if (event.key === 'End') {
      event.preventDefault()
      focusAndSelectRole(ROLES[ROLES.length - 1])
    }
  }

  const activeHighPrioStatus = summary.highPrioStatus[activeRole]

  return (
    <div className="mt-4 expanded:hidden">
      <div className="bg-surface-container-highest">
        <div
          role="tablist"
          aria-label={`${activeTeamName} roles`}
          className="flex w-full items-stretch"
        >
          {ROLES.map((role) => {
            const isSelected = activeRole === role
            const isHighPrioDepleted =
              summary.highPrioStatus[role] === 'depleted'

            return (
              <button
                key={role}
                ref={(element) => {
                  tabRefs.current[role] = element
                }}
                id={getTabId(role)}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={getPanelId(role)}
                aria-label={getRoleTabAccessibleName(role, isHighPrioDepleted)}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveRole(role)}
                onKeyDown={(event) => handleTabKeyDown(event, role)}
                className={`state-layer focus-ring-inset relative flex min-h-12 flex-auto items-center justify-center gap-1 px-1.5 text-label-medium transition-colors duration-[var(--duration-short2)] ease-standard focus-visible:outline-none medium:px-4 medium:text-title-small ${
                  isSelected ? 'text-primary' : 'text-on-surface-variant'
                }`}
              >
                <span className="whitespace-nowrap">{role}</span>
                {isHighPrioDepleted && (
                  <span
                    aria-hidden="true"
                    data-role-warning-dot=""
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-error"
                  />
                )}
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-1 bottom-0 h-[3px] rounded-t-[3px] bg-primary"
                  />
                )}
              </button>
            )
          })}
        </div>
        <div aria-hidden="true" className="h-px w-full bg-outline-variant" />
      </div>

      <div
        role="tabpanel"
        id={getPanelId(activeRole)}
        aria-labelledby={getTabId(activeRole)}
        className="mt-4 space-y-3"
      >
        {activeHighPrioStatus === 'not-set' && (
          <p className="text-label-medium text-on-surface-variant">
            Not set yet
          </p>
        )}

        {activeHighPrioStatus === 'depleted' && (
          <div className="flex items-center gap-2 rounded-small bg-error-container px-3 py-2 text-label-medium text-on-error-container">
            <Icon name="warning" size={18} className="shrink-0" />
            <span>No High Prio left</span>
          </div>
        )}

        {PRIO_LEVELS.map((prio) => {
          const rowMeta = getPrioRowMeta(prio)
          const cell: PoolCellTarget = {
            team: activeTeam,
            role: activeRole,
            prio,
          }
          const championIds = pools[activeTeam][activeRole][prio]
          const count = summary.cells[activeRole][prio]
          const visibleEntries = championIds.flatMap((championId) => {
            const champion = championsById.get(championId)
            return champion === undefined ? [] : [{ championId, champion }]
          })

          return (
            <section
              key={prio}
              className="rounded-medium border border-outline-variant bg-surface-container-low p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className={rowMeta.circleClasses} aria-hidden="true">
                    <Icon name={rowMeta.icon} size={18} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-title-small text-on-surface">{prio}</h3>
                    <p className="text-body-small text-on-surface-variant">
                      {rowMeta.caption}
                    </p>
                  </div>
                </div>

                {(() => {
                  const countText = formatPoolCountText(count)
                  return countText !== null ? (
                    <span className="shrink-0 text-label-medium tabular-nums text-on-surface-variant">
                      {countText}
                    </span>
                  ) : null
                })()}
              </div>

              {visibleEntries.length === 0 ? (
                <p className="mt-3 text-body-small text-on-surface-variant">
                  No champions yet.
                </p>
              ) : (
                <ul className="mt-3 flex flex-wrap items-start gap-1.5">
                  {visibleEntries.map(({ championId, champion }) => (
                    <PoolEntry
                      key={championId}
                      champion={champion}
                      teamName={activeTeamName}
                      role={activeRole}
                      prio={prio}
                      isLocked={lockedIds.has(championId)}
                      lockedGameNumber={lockGameMap.get(championId)}
                      opponentGames={opponentGamesByChampionId?.get(championId)}
                      onRemove={() => onRemoveChampion(cell, championId)}
                    />
                  ))}
                </ul>
              )}

              <div className="mt-4">
                <Button
                  ref={(element) => {
                    addButtonRefs.current[prio] = element
                  }}
                  variant="tonal"
                  aria-haspopup="dialog"
                  aria-label={formatAddChampionsButtonLabel(
                    activeTeamName,
                    activeRole,
                    prio,
                  )}
                  onClick={() =>
                    onOpenCell(cell, addButtonRefs.current[prio] ?? null)
                  }
                >
                  Add champions
                </Button>
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
