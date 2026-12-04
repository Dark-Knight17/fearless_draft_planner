import type { PrioLevel } from './poolBoard'

export interface PrioRowMeta {
  icon: 'star_filled' | 'star_half' | 'star'
  circleClasses: string
  caption: string
  shortLabel: 'High' | 'Semi' | 'Fearless'
}

export interface PoolCellPresentation {
  buttonClasses: string
  contentClasses: string
  countClasses: string
  emptyHintClasses: string
}

const BASE_CIRCLE_CLASSES =
  'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full'

const BASE_CELL_BUTTON_CLASSES =
  'state-layer focus-ring col-start-1 row-start-1 h-full w-full cursor-pointer rounded-medium text-left transition-[border-color,background-color,color] duration-[var(--duration-short4)] ease-standard'

const CELL_CONTENT_CLASSES =
  'pointer-events-none z-10 col-start-1 row-start-1 flex min-w-0 flex-col p-3'

const BASE_COUNT_CLASSES =
  'text-label-small tabular-nums transition-colors duration-[var(--duration-short4)] ease-standard'

const BASE_EMPTY_HINT_CLASSES =
  'flex flex-1 items-center justify-center px-2 py-4 text-center text-label-small transition-colors duration-[var(--duration-short4)] ease-standard'

const SELECTED_CELL_CLASSES: Record<
  PrioLevel,
  { button: string; text: string }
> = {
  'High Prio': {
    button:
      'border-3 border-high-prio bg-high-prio-container p-2.5 text-on-high-prio-container',
    text: 'text-on-high-prio-container',
  },
  'Semi Prio': {
    button:
      'border-3 border-semi-prio bg-semi-prio-container p-2.5 text-on-semi-prio-container',
    text: 'text-on-semi-prio-container',
  },
  'Fearless Prio': {
    button:
      'border-3 border-fearless-prio bg-fearless-prio-container p-2.5 text-on-fearless-prio-container',
    text: 'text-on-fearless-prio-container',
  },
}

export function getPrioRowMeta(prio: PrioLevel): PrioRowMeta {
  switch (prio) {
    case 'High Prio':
      return {
        icon: 'star_filled',
        circleClasses: `${BASE_CIRCLE_CLASSES} bg-high-prio text-on-high-prio`,
        caption: 'Primary picks',
        shortLabel: 'High',
      }
    case 'Semi Prio':
      return {
        icon: 'star_half',
        circleClasses: `${BASE_CIRCLE_CLASSES} bg-semi-prio text-on-semi-prio`,
        caption: 'Situational options',
        shortLabel: 'Semi',
      }
    case 'Fearless Prio':
      return {
        icon: 'star',
        circleClasses: `${BASE_CIRCLE_CLASSES} bg-fearless-prio text-on-fearless-prio`,
        caption: 'Deep series reserves',
        shortLabel: 'Fearless',
      }
  }
}

export function getPoolCellPresentation(
  prio: PrioLevel,
  isSelected: boolean,
): PoolCellPresentation {
  if (isSelected) {
    const selected = SELECTED_CELL_CLASSES[prio]
    return {
      buttonClasses: `${BASE_CELL_BUTTON_CLASSES} ${selected.button}`,
      contentClasses: CELL_CONTENT_CLASSES,
      countClasses: `${BASE_COUNT_CLASSES} ${selected.text}`,
      emptyHintClasses: `${BASE_EMPTY_HINT_CLASSES} ${selected.text}`,
    }
  }

  return {
    buttonClasses: `${BASE_CELL_BUTTON_CLASSES} border border-outline-variant bg-surface-container-low p-3 text-on-surface`,
    contentClasses: CELL_CONTENT_CLASSES,
    countClasses: `${BASE_COUNT_CLASSES} text-on-surface-variant`,
    emptyHintClasses: `${BASE_EMPTY_HINT_CLASSES} text-on-surface-variant`,
  }
}
