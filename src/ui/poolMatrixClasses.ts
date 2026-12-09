import type { PrioLevel } from './poolBoard'

export interface PrioRowMeta {
  icon: 'star_filled' | 'star_half' | 'star'
  circleClasses: string
  caption: string
}

export interface PoolCellPresentation {
  buttonClasses: string
  contentClasses: string
  countClasses: string
  addCueClasses: string
  emptyHintClasses: string
}

const BASE_CIRCLE_CLASSES =
  'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full'

const CELL_BUTTON_CLASSES =
  'state-layer focus-ring col-start-1 row-start-1 h-full w-full cursor-pointer rounded-medium border border-outline-variant bg-surface-container-low p-3 text-left text-on-surface transition-[border-color,background-color,color] duration-[var(--duration-short4)] ease-standard'

const CELL_CONTENT_CLASSES =
  'pointer-events-none z-10 col-start-1 row-start-1 flex min-w-0 flex-col p-3'

const COUNT_CLASSES =
  'text-label-small tabular-nums text-on-surface-variant transition-colors duration-[var(--duration-short4)] ease-standard'

const ADD_CUE_CLASSES =
  'inline-flex shrink-0 items-center justify-center text-on-surface-variant opacity-0 transition-opacity duration-[var(--duration-short2)] ease-standard group-hover:opacity-100 group-has-[>button:focus-visible]:opacity-100 pointer-coarse:opacity-100'

const EMPTY_HINT_CLASSES =
  'flex flex-1 items-center justify-center gap-1 px-2 py-4 text-center text-label-medium text-on-surface-variant transition-colors duration-[var(--duration-short4)] ease-standard'

export function getPrioRowMeta(prio: PrioLevel): PrioRowMeta {
  switch (prio) {
    case 'High Prio':
      return {
        icon: 'star_filled',
        circleClasses: `${BASE_CIRCLE_CLASSES} bg-high-prio text-on-high-prio`,
        caption: 'Primary picks',
      }
    case 'Semi Prio':
      return {
        icon: 'star_half',
        circleClasses: `${BASE_CIRCLE_CLASSES} bg-semi-prio text-on-semi-prio`,
        caption: 'Situational options',
      }
    case 'Fearless Prio':
      return {
        icon: 'star',
        circleClasses: `${BASE_CIRCLE_CLASSES} bg-fearless-prio text-on-fearless-prio`,
        caption: 'Deep series reserves',
      }
  }
}

export function getPoolCellPresentation(): PoolCellPresentation {
  return {
    buttonClasses: CELL_BUTTON_CLASSES,
    contentClasses: CELL_CONTENT_CLASSES,
    countClasses: COUNT_CLASSES,
    addCueClasses: ADD_CUE_CLASSES,
    emptyHintClasses: EMPTY_HINT_CLASSES,
  }
}
