import { useState } from 'react'
import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { Card } from './Card'
import { LockIcon } from './DraftIcons'
import { Icon } from './Icon'
import type { VaultGame } from './vault'

export interface FearlessVaultProps {
  vaultGames: readonly VaultGame[]
  lockedCount: number
  teamNames: Record<Team, string>
  championsById: ReadonlyMap<string, Champion>
}

interface TeamVaultPicksProps {
  team: Team
  teamName: string
  gameNumber: number
  championIds: readonly string[]
  championsById: ReadonlyMap<string, Champion>
}

function TeamVaultPicks({
  team,
  teamName,
  gameNumber,
  championIds,
  championsById,
}: TeamVaultPicksProps) {
  const isTeam1 = team === 'team1'
  const groupClasses = isTeam1
    ? 'border-team1-container bg-team1-container'
    : 'border-team2-container bg-team2-container'
  const dotClasses = isTeam1 ? 'bg-team1' : 'bg-team2'
  const nameClasses = isTeam1
    ? 'text-on-team1-container'
    : 'text-on-team2-container'

  return (
    <div
      className={`flex max-w-full min-w-0 flex-wrap items-center gap-2.5 rounded-small border px-2.5 py-1.5 ${groupClasses}`}
    >
      <span
        className={`inline-flex min-w-0 max-w-full items-center gap-1.5 text-label-small font-semibold ${nameClasses}`}
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${dotClasses}`}
        />
        <span title={teamName} className="min-w-0 truncate">
          {teamName}
        </span>
      </span>

      <ul
        aria-label={`${teamName} Game ${gameNumber} picks`}
        className="flex min-w-0 flex-wrap items-center gap-1.5"
      >
        {championIds.map((championId) => {
          const champion = championsById.get(championId)

          return (
            <li key={championId} className="shrink-0">
              {champion !== undefined ? (
                <img
                  src={champion.iconUrl}
                  alt={champion.name}
                  title={champion.name}
                  loading="lazy"
                  width={32}
                  height={32}
                  className="h-8 w-8 rounded-small border border-outline-variant bg-surface-container-high object-cover"
                />
              ) : (
                <span
                  title={championId}
                  className="inline-flex h-8 max-w-24 items-center rounded-small border border-outline-variant bg-surface-container px-1.5 text-[11px] font-medium text-on-surface-variant"
                >
                  <span className="truncate">{championId}</span>
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function FearlessVault({
  vaultGames,
  lockedCount,
  teamNames,
  championsById,
}: FearlessVaultProps) {
  const [isOpen, setIsOpen] = useState(() =>
    window.matchMedia('(min-width: 37.5rem)').matches,
  )

  return (
    <Card variant="filled" className="isolate mt-4">
      <details
        open={isOpen}
        onToggle={(event) => setIsOpen(event.currentTarget.open)}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between rounded-small px-1 py-0.5 text-title-small text-on-surface select-none focus-ring">
          <span className="inline-flex items-center gap-2 align-middle">
            <LockIcon className="h-4 w-4 shrink-0 text-on-surface-variant" />
            <span>Fearless vault: {lockedCount} locked</span>
          </span>
          <Icon
            name="expand_more"
            size={18}
            className={`shrink-0 text-on-surface-variant transition-transform duration-short2 ease-standard ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </summary>

      {vaultGames.length === 0 ? (
        <p className="mt-3 rounded-medium border border-outline-variant bg-surface-container-low px-3.5 py-3 text-body-small text-on-surface-variant">
          No champions locked yet. Picks lock when you record a game.
        </p>
      ) : (
        <div className="mt-3 min-w-0">
          <ol aria-label="Fearless vault games" className="min-w-0 space-y-2">
            {vaultGames.map((game) => {
              const isTeam1Winner = game.winner === 'team1'
              const winnerBadgeClasses = isTeam1Winner
                ? 'border-team1-container bg-team1-container text-on-team1-container'
                : 'border-team2-container bg-team2-container text-on-team2-container'
              const winnerDotClasses = isTeam1Winner
                ? 'bg-team1'
                : 'bg-team2'

              return (
                <li
                  key={game.gameNumber}
                  className="flex min-w-0 flex-col items-start gap-2 rounded-medium border border-outline-variant bg-surface-container-low px-3 py-2 medium:flex-row medium:items-center medium:gap-3"
                >
                  <span
                    className={`inline-flex max-w-full min-w-0 flex-wrap items-center gap-1.5 rounded-small border px-2.5 py-1 text-label-small font-medium ${winnerBadgeClasses}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 shrink-0 rounded-full ${winnerDotClasses}`}
                    />
                    <span className="min-w-0 break-words">
                      Game {game.gameNumber} · {teamNames[game.winner]} won
                    </span>
                  </span>

                  <div className="flex min-w-0 flex-col gap-2 medium:flex-row medium:items-center medium:gap-2.5">
                    <TeamVaultPicks
                      team="team1"
                      teamName={teamNames.team1}
                      gameNumber={game.gameNumber}
                      championIds={game.picks.team1}
                      championsById={championsById}
                    />
                    <TeamVaultPicks
                      team="team2"
                      teamName={teamNames.team2}
                      gameNumber={game.gameNumber}
                      championIds={game.picks.team2}
                      championsById={championsById}
                    />
                  </div>
                </li>
              )
            })}
          </ol>
        </div>
      )}
      </details>
    </Card>
  )
}
