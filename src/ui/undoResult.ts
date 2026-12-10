import type { SavedDraft } from '../data/seriesStorage'
import { undoLastGame } from '../engine/rules'
import type { Series } from '../engine/types'
import { draftFromGame } from './draftConversion'
import type { DraftState } from './draftSlots'

export interface UndoResult {
  series: Series
  restoredDraft: DraftState
  savedDraft: SavedDraft
  announcement: string
}

export function createUndoResultResolver(currentSeries: Series | null) {
  return (
    seriesToUndo: Series | null | undefined = currentSeries,
  ): UndoResult | null => {
    if (seriesToUndo === null || seriesToUndo.games.length === 0) {
      return null
    }

    const removedGame = seriesToUndo.games[seriesToUndo.games.length - 1]
    if (removedGame === undefined) {
      return null
    }

    const nextSeries = undoLastGame(seriesToUndo)
    const restoredDraft = draftFromGame(removedGame, nextSeries)

    return {
      series: nextSeries,
      restoredDraft,
      savedDraft: {
        picks: restoredDraft.picks,
        bans: restoredDraft.bans,
        firstPick: restoredDraft.firstPick,
      },
      announcement: `Undid Game ${removedGame.gameNumber}.`,
    }
  }
}