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
    ? 'border-emerald-500/30 bg-emerald-950/20'
    : 'border-amber-500/30 bg-amber-950/20'
  const dotClasses = isTeam1 ? 'bg-emerald-400' : 'bg-amber-400'
  const nameClasses = isTeam1 ? 'text-emerald-200' : 'text-amber-200'

  return (
    <div
      className={`inline-flex items-center gap-2.5 rounded-lg border px-2.5 py-1.5 ${groupClasses}`}
    >
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${nameClasses}`}
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${dotClasses}`}
        />
        <span>{teamName}</span>
      </span>

      <ul
        aria-label={`${teamName} Game ${gameNumber} picks`}
        className="flex items-center gap-1.5"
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
                  className="h-8 w-8 rounded-md border border-slate-700/80 bg-slate-800 object-cover"
                />
              ) : (
                <span
                  title={championId}
                  className="inline-flex h-8 max-w-24 items-center rounded-md border border-slate-700/80 bg-slate-900 px-1.5 text-[11px] font-medium text-slate-300"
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
  const [isOpen, setIsOpen] = useState(true)

  return (
    <Card variant="filled" className="mt-4">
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
        <p className="mt-3 rounded-xl border border-slate-800/80 bg-slate-950/50 px-3.5 py-3 text-xs text-slate-400">
          No champions locked yet. Picks lock when you record a game.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto pb-1">
          <ol aria-label="Fearless vault games" className="min-w-max space-y-2">
            {vaultGames.map((game) => {
              const isTeam1Winner = game.winner === 'team1'
              const winnerBadgeClasses = isTeam1Winner
                ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                : 'border-amber-500/35 bg-amber-950/30 text-amber-200'
              const winnerDotClasses = isTeam1Winner
                ? 'bg-emerald-400'
                : 'bg-amber-400'

              return (
                <li
                  key={game.gameNumber}
                  className="flex items-center gap-3 rounded-xl border border-slate-800/90 bg-slate-950/65 px-3 py-2"
                >
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${winnerBadgeClasses}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 shrink-0 rounded-full ${winnerDotClasses}`}
                    />
                    <span>
                      Game {game.gameNumber}, {teamNames[game.winner]} won
                    </span>
                  </span>

                  <div className="flex items-center gap-2.5">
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
