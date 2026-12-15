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

export interface SeriesSettingsDialogProps {
  open: boolean
  series: Series
  linkedTeamIds: LinkedTeamIds
  teamDirectory: readonly ImportedTeamSummary[]
  dataLoaded: boolean
  dataLoadProps: ScoutingDataLoadProps
  triggerElement?: HTMLElement | null
  focusTeam?: Team | null
  onChangeLinkedTeamId: (team: Team, teamId: string | null) => void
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
  onChangeLinkedTeamId,
  onClose,
}: SeriesSettingsDialogProps) {
  const closeDialogRef = useRef<(() => void) | null>(null)

  return (
    <DialogShell
      open={open}
      title="Series settings"
      body="Link each team to the loaded dataset to show Team tendencies, picker stats, and opponent tags. Linking does not change the team names you entered."
      closeOnBackdropClick
      triggerElement={triggerElement}
      onClose={onClose}
      closeDialogRef={closeDialogRef}
      className="fixed inset-0 m-auto w-[min(34rem,calc(100vw-2rem))] max-h-[88dvh] overflow-y-auto overscroll-contain rounded-extra-large border border-outline-variant bg-surface-container-high p-6 text-on-surface shadow-level-3 backdrop:bg-scrim/32"
    >
      <div className="mt-5 space-y-5">
        {!dataLoaded && <ScoutingDataLoadNotice {...dataLoadProps} />}

        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-title-small text-team1">{series.team1Name}</h3>
            <TeamLinkCombobox
              teamSlotLabel={series.team1Name}
              teams={teamDirectory}
              selectedTeamId={linkedTeamIds.team1 ?? null}
              dataLoaded={dataLoaded}
              autoFocusInput={focusTeam === 'team1'}
              onSelectTeamId={(teamId) => onChangeLinkedTeamId('team1', teamId)}
            />
          </div>

          <div className="space-y-2 border-t border-outline-variant pt-4">
            <h3 className="text-title-small text-team2">{series.team2Name}</h3>
            <TeamLinkCombobox
              teamSlotLabel={series.team2Name}
              teams={teamDirectory}
              selectedTeamId={linkedTeamIds.team2 ?? null}
              dataLoaded={dataLoaded}
              autoFocusInput={focusTeam === 'team2'}
              onSelectTeamId={(teamId) => onChangeLinkedTeamId('team2', teamId)}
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
