import type { Champion } from '../data/championParser'
import type { CompactStripSummary } from './boardMode'
import { IconButton } from './IconButton'
import { TeamMarker } from './TeamMarker'

export interface CompactDraftStripProps {
  summary: CompactStripSummary
  championsById: ReadonlyMap<string, Champion>
  controlsId: string
  expanded: boolean
  onExpand: () => void
}

export function CompactDraftStrip({
  summary,
  championsById,
  controlsId,
  expanded,
  onExpand,
}: CompactDraftStripProps) {
  return (
    <div className="flex h-12 min-w-0 items-center gap-1.5 rounded-medium bg-surface-container-low px-2.5">
      {summary.complete ? (
        <span className="min-w-0 flex-1 truncate text-title-small text-on-surface">
          {summary.label}
        </span>
      ) : (
        <>
          <TeamMarker team={summary.team} size="compact" />

          <div className="min-w-0 flex-1">
            <p className="truncate text-label-medium text-on-surface">
              {summary.teamName}
            </p>
            <p className="truncate text-label-small text-on-surface-variant">
              {summary.targetLabel}
            </p>
          </div>

          <div
            aria-hidden="true"
            className="flex shrink-0 items-center gap-0.5"
          >
            {summary.groupSlots.map((championId, index) => {
              const champion =
                championId === null ? undefined : championsById.get(championId)
              const isActiveSlot = index === summary.slotIndex
              return (
                <span
                  key={index}
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border ${
                    isActiveSlot
                      ? 'border-outline bg-surface-container-high'
                      : 'border-outline-variant bg-surface-container'
                  }`}
                >
                  {champion !== undefined && (
                    <img
                      key={champion.id}
                      src={champion.iconUrl}
                      alt=""
                      loading="lazy"
                      width={28}
                      height={28}
                      className={`slot-icon-enter h-full w-full object-cover ${
                        summary.kind === 'ban' ? 'grayscale opacity-75' : ''
                      }`}
                    />
                  )}
                </span>
              )
            })}
          </div>
        </>
      )}

      <IconButton
        icon="expand_more"
        label="Expand board"
        size="compact"
        aria-expanded={expanded}
        aria-controls={controlsId}
        onClick={() => onExpand()}
        className="shrink-0"
      />
    </div>
  )
}
