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

export const COMPACT_CHAMPION_TILE_MIN_WIDTH_PX = 64
export const MEDIUM_CHAMPION_TILE_MIN_WIDTH_PX = 72
export const CHAMPION_GRID_GAP_PX = 8
export const CHAMPION_GRID_LIST_CLASSES =
  'grid grid-cols-[repeat(auto-fill,minmax(var(--champion-tile-min-width),1fr))] gap-2'

export function getChampionGridColumnCount(
  containerWidth: number,
  isMediumUp: boolean,
): number {
  const minTileWidth = isMediumUp
    ? MEDIUM_CHAMPION_TILE_MIN_WIDTH_PX
    : COMPACT_CHAMPION_TILE_MIN_WIDTH_PX
  if (containerWidth <= minTileWidth) {
    return 1
  }
  return Math.max(
    1,
    Math.floor(
      (containerWidth + CHAMPION_GRID_GAP_PX) /
        (minTileWidth + CHAMPION_GRID_GAP_PX),
    ),
  )
}

export function shouldRenderTileStatusLine(statusLabel: string | null): boolean {
  return statusLabel !== null
}

export interface ChampionTilePresentation {
  markerTeam: Team | null
  overlayIcon: 'block' | 'lock' | null
  statusIcon: 'check' | 'lock' | null
  statusLabel: string | null
  showStatusLine: boolean
  tileClasses: string
  imageClasses: string
  overlayClasses: string | null
  nameClasses: string
  statusLabelClasses: string
}

export function formatCompactLockLabel(gameNumber: number): string {
  return `G${gameNumber}`
}

const BASE_TILE_CLASSES =
  'isolate flex w-full min-w-0 flex-col items-center gap-1 rounded-small bg-surface-container p-1.5 text-center focus-ring transition-[box-shadow,background-color,color] duration-[var(--duration-short4)] ease-standard'

const BASE_IMAGE_CLASSES =
  'h-full w-full rounded-small bg-surface-container-high object-cover transition-[filter,opacity] duration-[var(--duration-short4)] ease-standard'

const BASE_NAME_CLASSES =
  'w-full truncate text-label-small transition-colors duration-[var(--duration-short4)] ease-standard'

const BASE_STATUS_LABEL_CLASSES =
  'inline-flex w-full min-w-0 items-center justify-center gap-0.5 whitespace-nowrap text-label-small transition-colors duration-[var(--duration-short4)] ease-standard'

const CIRCLE_OVERLAY_CLASSES =
  'inline-flex h-6 w-6 items-center justify-center rounded-full bg-scrim/75 text-on-surface medium:h-7 medium:w-7'

export function getChampionTilePresentation({
  status,
  selectedTeam,
  lockedGameNumber,
}: ChampionTilePresentationInput): ChampionTilePresentation {
  switch (status.kind) {
    case 'available': {
      const hasLockGame = lockedGameNumber !== undefined
      const statusIcon = hasLockGame ? 'lock' : null
      const statusLabel = hasLockGame
        ? formatCompactLockLabel(lockedGameNumber)
        : null
      const showStatusLine = shouldRenderTileStatusLine(statusLabel)

      if (selectedTeam === null) {
        return {
          markerTeam: null,
          overlayIcon: null,
          statusIcon,
          statusLabel,
          showStatusLine,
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
        statusIcon,
        statusLabel,
        showStatusLine,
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
      const statusLabel = status.kind === 'picked' ? 'Picked' : 'Added'

      return {
        markerTeam: status.kind === 'picked' ? status.team : null,
        overlayIcon: null,
        statusIcon: 'check',
        statusLabel,
        showStatusLine: shouldRenderTileStatusLine(statusLabel),
        tileClasses: `${BASE_TILE_CLASSES} cursor-not-allowed ${ringClasses}`,
        imageClasses: BASE_IMAGE_CLASSES,
        overlayClasses: null,
        nameClasses: `${BASE_NAME_CLASSES} text-on-surface`,
        statusLabelClasses: `${BASE_STATUS_LABEL_CLASSES} ${teamTextClass}`,
      }
    }

    case 'banned': {
      const statusLabel = 'Banned'
      return {
        markerTeam: status.team,
        overlayIcon: 'block',
        statusIcon: null,
        statusLabel,
        showStatusLine: shouldRenderTileStatusLine(statusLabel),
        tileClasses: `${BASE_TILE_CLASSES} cursor-not-allowed`,
        imageClasses: `${BASE_IMAGE_CLASSES} grayscale`,
        overlayClasses: CIRCLE_OVERLAY_CLASSES,
        nameClasses: `${BASE_NAME_CLASSES} text-on-surface-variant line-through`,
        statusLabelClasses: `${BASE_STATUS_LABEL_CLASSES} text-on-surface-variant`,
      }
    }

    case 'locked': {
      const statusLabel =
        lockedGameNumber !== undefined
          ? formatCompactLockLabel(lockedGameNumber)
          : 'Locked'
      return {
        markerTeam: null,
        overlayIcon: 'lock',
        statusIcon: 'lock',
        statusLabel,
        showStatusLine: shouldRenderTileStatusLine(statusLabel),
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
  lockedGameNumber?: number,
): string {
  if (statusLabel === null) {
    return `${championName}, Available`
  }

  if (
    lockedGameNumber !== undefined &&
    statusLabel === formatCompactLockLabel(lockedGameNumber)
  ) {
    return `${championName}, ${statusLabel}, locked in Game ${lockedGameNumber}`
  }

  return `${championName}, ${statusLabel}`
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
