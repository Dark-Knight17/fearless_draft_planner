import { useId, useRef } from 'react'
import type { Champion } from '../data/championParser'
import type { ChampionNameResolver } from '../data/championResolver'
import type { ImportedSeries } from '../data/seriesImport'
import type { TendencyTimeWindow } from '../data/teamTendencies'
import { DialogShell } from './DialogShell'
import { IconButton } from './IconButton'
import { RealSeriesDetail } from './RealSeriesDetail'
import type { ForkAttemptResult, ForkSeriesRequest } from './RealSeriesDetail'
import {
  formatSeriesSheetSubtitle,
  formatSeriesSheetTitle,
} from './realSeries'
import type { ScoutingFilterState } from './scoutingFilter'
import type { CatalogLoadState } from './useChampionCatalog'

const SERIES_SHEET_DIALOG_CLASSES =
  'sheet-shell fixed inset-0 m-0 h-dvh max-h-dvh w-dvw max-w-dvw overflow-hidden overscroll-contain rounded-none border-0 bg-surface p-0 text-on-surface shadow-level-0 backdrop:bg-scrim/32 expanded:inset-y-0 expanded:right-0 expanded:left-auto expanded:h-dvh expanded:max-h-dvh expanded:w-[480px] expanded:max-w-[480px] expanded:rounded-l-large expanded:border-l expanded:border-outline/50 expanded:bg-surface-container-low expanded:shadow-level-1'

export interface SeriesDetailSheetProps {
  series: ImportedSeries | null
  allSeries: readonly ImportedSeries[]
  hasDraftActions?: boolean
  seriesKey: string
  triggerElement?: HTMLElement | null
  catalogState: CatalogLoadState
  championsById: ReadonlyMap<string, Champion>
  resolver: ChampionNameResolver | null
  scoutingFilter?: ScoutingFilterState
  onScoutingWindowChange?: (window: TendencyTimeWindow) => void
  onScoutingCurrentRosterChange?: (currentRosterOnly: boolean) => void
  hasActiveSeries: boolean
  onClose: () => void
  onForkSeries: (request: ForkSeriesRequest) => ForkAttemptResult
}

export function SeriesDetailSheet({
  series,
  allSeries,
  hasDraftActions = false,
  seriesKey,
  triggerElement,
  catalogState,
  championsById,
  resolver,
  scoutingFilter,
  onScoutingWindowChange,
  onScoutingCurrentRosterChange,
  hasActiveSeries,
  onClose,
  onForkSeries,
}: SeriesDetailSheetProps) {
  const titleId = useId()
  const closeDialogRef = useRef<(() => void) | null>(null)

  const titleText = series === null ? '' : formatSeriesSheetTitle(series)
  const subtitleText = series === null ? '' : formatSeriesSheetSubtitle(series)

  return (
    <DialogShell
      open={series !== null}
      ariaLabelledBy={titleId}
      className={SERIES_SHEET_DIALOG_CLASSES}
      closeOnBackdropClick
      triggerElement={triggerElement}
      onClose={onClose}
      closeDialogRef={closeDialogRef}
    >
      {series !== null && (
        <div className="flex h-dvh flex-col">
          <header className="flex shrink-0 items-center gap-2 border-b border-outline-variant px-2 py-2.5 medium:px-4 expanded:flex-row-reverse expanded:px-5">
            <IconButton
              icon="close"
              label="Close series details"
              data-dialog-initial-focus=""
              onClick={() => closeDialogRef.current?.()}
              className="shrink-0"
            />
            <div className="min-w-0 flex-1 pr-2 expanded:pr-0 expanded:pl-1">
              <h2
                id={titleId}
                title={titleText}
                className="truncate text-title-medium text-on-surface"
              >
                {titleText}
              </h2>
              <p
                title={subtitleText}
                className="truncate text-label-small text-on-surface-variant"
              >
                {subtitleText}
              </p>
            </div>
          </header>

          <div
            data-series-sheet-scroller=""
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 medium:px-6"
          >
            <RealSeriesDetail
              key={seriesKey}
              series={series}
              allSeries={allSeries}
              hasDraftActions={hasDraftActions}
              catalogState={catalogState}
              championsById={championsById}
              resolver={resolver}
              scoutingFilter={scoutingFilter}
              onScoutingWindowChange={onScoutingWindowChange}
              onScoutingCurrentRosterChange={onScoutingCurrentRosterChange}
              hasActiveSeries={hasActiveSeries}
              onForkSeries={onForkSeries}
              onForkSuccess={() => closeDialogRef.current?.()}
            />
          </div>
        </div>
      )}
    </DialogShell>
  )
}
