import type { Team } from '../engine/types'
import type { ChampionStatus } from './championStatus'

export type ChampionTileStatus =
  | ChampionStatus
  | { kind: 'added'; team: Team }

export interface ChampionTilePresentationInput {
  status: ChampionTileStatus
  selectedTeam: Team | null
  lockedGameNumber?: number
}

export interface ChampionTilePresentation {
  markerTeam: Team | null
  overlayIcon: 'block' | 'lock' | null
  statusIcon: 'check' | null
  statusLabel: string | null
  tileClasses: string
  imageClasses: string
  overlayClasses: string | null
  nameClasses: string
  statusLabelClasses: string
}

const BASE_TILE_CLASSES =
  'isolate flex w-full min-w-0 flex-col items-center gap-1.5 rounded-medium bg-surface-container-low p-2 medium:p-2.5 text-center focus-ring transition-[box-shadow,background-color,color] duration-[var(--duration-short4)] ease-standard'

const BASE_IMAGE_CLASSES =
  'h-16 w-16 rounded-small bg-surface-container-high object-cover transition-[filter,opacity] duration-[var(--duration-short4)] ease-standard'

const BASE_NAME_CLASSES =
  'w-full truncate text-label-medium transition-colors duration-[var(--duration-short4)] ease-standard'

const BASE_STATUS_LABEL_CLASSES =
  'inline-flex min-h-4 items-center justify-center gap-1 text-label-small transition-colors duration-[var(--duration-short4)] ease-standard'

const CIRCLE_OVERLAY_CLASSES =
  'inline-flex h-8 w-8 items-center justify-center rounded-full bg-scrim/75 text-on-surface'

export function getChampionTilePresentation({
  status,
  selectedTeam,
  lockedGameNumber,
}: ChampionTilePresentationInput): ChampionTilePresentation {
  switch (status.kind) {
    case 'available': {
      const statusLabel =
        lockedGameNumber !== undefined
          ? `Locked · Game ${lockedGameNumber}`
          : null

      if (selectedTeam === null) {
        return {
          markerTeam: null,
          overlayIcon: null,
          statusIcon: null,
          statusLabel,
          tileClasses: `${BASE_TILE_CLASSES} cursor-default text-on-surface-variant`,
          imageClasses: `${BASE_IMAGE_CLASSES} opacity-75`,
          overlayClasses: null,
          nameClasses: `${BASE_NAME_CLASSES} text-on-surface-variant`,
          statusLabelClasses: `${BASE_STATUS_LABEL_CLASSES} text-on-surface-variant`,
        }
      }

      return {
        markerTeam: null,
        overlayIcon: null,
        statusIcon: null,
        statusLabel,
        tileClasses: `${BASE_TILE_CLASSES} state-layer cursor-pointer text-on-surface`,
        imageClasses: BASE_IMAGE_CLASSES,
        overlayClasses: null,
        nameClasses: `${BASE_NAME_CLASSES} text-on-surface`,
        statusLabelClasses: `${BASE_STATUS_LABEL_CLASSES} text-on-surface-variant`,
      }
    }

    case 'picked':
    case 'added': {
      const ringClasses =
        status.team === 'team1'
          ? 'ring-3 ring-inset ring-team1'
          : 'ring-3 ring-inset ring-team2'
      const teamTextClass =
        status.team === 'team1' ? 'text-team1' : 'text-team2'

      return {
        markerTeam: status.team,
        overlayIcon: null,
        statusIcon: 'check',
        statusLabel: status.kind === 'picked' ? 'Picked' : 'Added',
        tileClasses: `${BASE_TILE_CLASSES} cursor-not-allowed ${ringClasses}`,
        imageClasses: BASE_IMAGE_CLASSES,
        overlayClasses: null,
        nameClasses: `${BASE_NAME_CLASSES} text-on-surface`,
        statusLabelClasses: `${BASE_STATUS_LABEL_CLASSES} ${teamTextClass}`,
      }
    }

    case 'banned': {
      return {
        markerTeam: status.team,
        overlayIcon: 'block',
        statusIcon: null,
        statusLabel: 'Banned',
        tileClasses: `${BASE_TILE_CLASSES} cursor-not-allowed`,
        imageClasses: `${BASE_IMAGE_CLASSES} grayscale`,
        overlayClasses: CIRCLE_OVERLAY_CLASSES,
        nameClasses: `${BASE_NAME_CLASSES} text-on-surface-variant line-through`,
        statusLabelClasses: `${BASE_STATUS_LABEL_CLASSES} text-on-surface-variant`,
      }
    }

    case 'locked': {
      return {
        markerTeam: null,
        overlayIcon: 'lock',
        statusIcon: null,
        statusLabel:
          lockedGameNumber !== undefined
            ? `Locked · Game ${lockedGameNumber}`
            : 'Locked',
        tileClasses: `${BASE_TILE_CLASSES} cursor-not-allowed`,
        imageClasses: `${BASE_IMAGE_CLASSES} grayscale opacity-50`,
        overlayClasses: CIRCLE_OVERLAY_CLASSES,
        nameClasses: `${BASE_NAME_CLASSES} text-on-surface`,
        statusLabelClasses: `${BASE_STATUS_LABEL_CLASSES} text-on-surface`,
      }
    }
  }
}

export function getChampionTileAriaLabel(
  championName: string,
  statusLabel: string | null,
): string {
  return `${championName}, ${statusLabel ?? 'Available'}`
}

export interface ChampionTileAccessibleDescriptionInput {
  status: ChampionTileStatus
  teamNames: Record<Team, string>
  selectedTeam: Team | null
  lockedGameNumber?: number
  unselectedTargetLabel: 'slot' | 'cell'
}

export function getChampionTileAccessibleDescription({
  status,
  teamNames,
  selectedTeam,
  lockedGameNumber,
  unselectedTargetLabel,
}: ChampionTileAccessibleDescriptionInput): string | null {
  const lockedDescription =
    lockedGameNumber === undefined
      ? 'Locked for the rest of the series.'
      : `Locked for the rest of the series (picked in Game ${lockedGameNumber}).`
  const targetDescription =
    unselectedTargetLabel === 'cell'
      ? 'Select a cell to add.'
      : 'Select a slot to assign.'

  switch (status.kind) {
    case 'picked':
      return `Picked by ${teamNames[status.team]} this game.`
    case 'banned':
      return `Banned by ${teamNames[status.team]} this game.`
    case 'added':
      return 'Already added to this cell.'
    case 'locked':
      return lockedDescription
    case 'available':
      if (lockedGameNumber !== undefined) {
        return selectedTeam === null
          ? `${lockedDescription} ${targetDescription}`
          : lockedDescription
      }
      return selectedTeam === null ? targetDescription : null
  }
}
