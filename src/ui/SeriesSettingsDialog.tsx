import { useRef } from 'react'
import type { LinkedTeamIds } from '../data/seriesStorage'
import type { ImportedTeamSummary } from '../data/teamDirectory'
import type { Series, Team } from '../engine/types'
import { Button } from './Button'
import { DialogShell } from './DialogShell'
import {
  ScoutingDataLoadNotice,
  type ScoutingDataLoadProps,
} from './ScoutingDataLoadNotice'
import { TeamLinkCombobox } from './TeamLinkCombobox'
import { TextField } from './TextField'
import { getRenameToLinkedTeamSuggestion } from './teamLinkComboboxState'

export interface SeriesSettingsDialogProps {
  open: boolean
  series: Series
  linkedTeamIds: LinkedTeamIds
  teamDirectory: readonly ImportedTeamSummary[]
  dataLoaded: boolean
  dataLoadProps: ScoutingDataLoadProps
  triggerElement?: HTMLElement | null
  focusTeam?: Team | null
  onChangeTeamName: (team: Team, name: string) => void
  onChangeLinkedTeamId: (
    team: Team,
    teamId: string | null,
    selectedTeam?: ImportedTeamSummary | null,
  ) => void
  onClose: () => void
}

export function SeriesSettingsDialog({
  open,
  series,
  linkedTeamIds,
  teamDirectory,
  dataLoaded,
  dataLoadProps,
  triggerElement,
  focusTeam = null,
  onChangeTeamName,
  onChangeLinkedTeamId,
  onClose,
}: SeriesSettingsDialogProps) {
  const closeDialogRef = useRef<(() => void) | null>(null)
  const linkedTeam1 =
    linkedTeamIds.team1 !== undefined
      ? (teamDirectory.find((team) => team.id === linkedTeamIds.team1) ?? null)
      : null
  const linkedTeam2 =
    linkedTeamIds.team2 !== undefined
      ? (teamDirectory.find((team) => team.id === linkedTeamIds.team2) ?? null)
      : null
  const team1RenameSuggestion = getRenameToLinkedTeamSuggestion(
    series.team1Name,
    linkedTeam1?.name,
  )
  const team2RenameSuggestion = getRenameToLinkedTeamSuggestion(
    series.team2Name,
    linkedTeam2?.name,
  )

  return (
    <DialogShell
      open={open}
      title="Series settings"
      body="Link each team to the loaded dataset to show Team tendencies, picker stats, and opponent tags."
      closeOnBackdropClick
      triggerElement={triggerElement}
      onClose={onClose}
      closeDialogRef={closeDialogRef}
      className="fixed inset-0 m-auto w-[min(34rem,calc(100vw-2rem))] max-h-[88dvh] overflow-y-auto overscroll-contain rounded-extra-large border border-outline-variant bg-surface-container-high p-6 text-on-surface shadow-level-3 backdrop:bg-scrim/32"
    >
      <div className="mt-5 space-y-5">
        {!dataLoaded && <ScoutingDataLoadNotice {...dataLoadProps} />}

        <div className="space-y-4">
          <div className="space-y-3">
            <TextField
              label="Team 1 name"
              value={series.team1Name}
              onChange={(value) => onChangeTeamName('team1', value)}
              placeholder="Team 1"
              maxLength={40}
            />
            {team1RenameSuggestion !== null && (
              <div className="-mt-1.5 flex items-start">
                <Button
                  variant="text"
                  data-rename-to-linked="team1"
                  onClick={() => onChangeTeamName('team1', team1RenameSuggestion)}
                  className="!h-auto min-h-10 max-w-full !whitespace-normal py-1.5 text-left break-words"
                >
                  Rename to {team1RenameSuggestion}
                </Button>
              </div>
            )}
            <TeamLinkCombobox
              teamSlotLabel={series.team1Name || 'Team 1'}
              teams={teamDirectory}
              selectedTeamId={linkedTeamIds.team1 ?? null}
              dataLoaded={dataLoaded}
              autoFocusInput={focusTeam === 'team1'}
              onSelectTeamId={(teamId, selectedTeam) =>
                onChangeLinkedTeamId('team1', teamId, selectedTeam)
              }
            />
          </div>

          <div className="space-y-3 border-t border-outline-variant pt-4">
            <TextField
              label="Team 2 name"
              value={series.team2Name}
              onChange={(value) => onChangeTeamName('team2', value)}
              placeholder="Team 2"
              maxLength={40}
            />
            {team2RenameSuggestion !== null && (
              <div className="-mt-1.5 flex items-start">
                <Button
                  variant="text"
                  data-rename-to-linked="team2"
                  onClick={() => onChangeTeamName('team2', team2RenameSuggestion)}
                  className="!h-auto min-h-10 max-w-full !whitespace-normal py-1.5 text-left break-words"
                >
                  Rename to {team2RenameSuggestion}
                </Button>
              </div>
            )}
            <TeamLinkCombobox
              teamSlotLabel={series.team2Name || 'Team 2'}
              teams={teamDirectory}
              selectedTeamId={linkedTeamIds.team2 ?? null}
              dataLoaded={dataLoaded}
              autoFocusInput={focusTeam === 'team2'}
              onSelectTeamId={(teamId, selectedTeam) =>
                onChangeLinkedTeamId('team2', teamId, selectedTeam)
              }
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            variant="filled"
            data-dialog-initial-focus=""
            onClick={() => closeDialogRef.current?.()}
          >
            Done
          </Button>
        </div>
      </div>
    </DialogShell>
  )
}
