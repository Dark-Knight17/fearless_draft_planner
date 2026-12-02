import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { Card } from './Card'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { TeamMarker } from './TeamMarker'
import { getDraftSlotClasses } from './draftSlotClasses'
import type { DraftSlot, FiveSlots, SlotIndex, SlotKind } from './draftSlots'

export interface TeamDraftCardProps {
  team: Team
  teamName: string
  picks: FiveSlots
  bans: FiveSlots
  selectedSlot: DraftSlot | null
  championsById: ReadonlyMap<string, Champion>
  onSelectSlot: (slot: DraftSlot | null) => void
  onClearSlot: (slot: DraftSlot) => void
}

const SLOT_INDICES: readonly SlotIndex[] = [0, 1, 2, 3, 4]

function isSameSlot(a: DraftSlot | null, b: DraftSlot): boolean {
  return (
    a !== null &&
    a.team === b.team &&
    a.kind === b.kind &&
    a.index === b.index
  )
}

function countFilled(slots: FiveSlots): number {
  let count = 0
  for (const item of slots) {
    if (item !== null) count += 1
  }
  return count
}

export function TeamDraftCard({
  team,
  teamName,
  picks,
  bans,
  selectedSlot,
  championsById,
  onSelectSlot,
  onClearSlot,
}: TeamDraftCardProps) {
  const filledPicks = countFilled(picks)
  const filledBans = countFilled(bans)

  function renderSlotButton(kind: SlotKind, index: SlotIndex) {
    const slot: DraftSlot = { team, kind, index }
    const championId = kind === 'pick' ? picks[index] : bans[index]
    const champion =
      championId === null ? undefined : championsById.get(championId)
    const displayName = champion?.name ?? championId
    const isSelected = isSameSlot(selectedSlot, slot)
    const isFilled = championId !== null
    const slotNumber = index + 1
    const ariaLabel = `${teamName} ${kind} ${slotNumber}, ${displayName ?? 'empty'}`
    const slotClasses = getDraftSlotClasses({
      team,
      kind,
      isFilled,
      isSelected,
    })

    return (
      <li
        key={`${kind}-${slotNumber}`}
        className="isolate grid min-w-0 items-center"
      >
        <button
          type="button"
          aria-label={ariaLabel}
          aria-pressed={isSelected}
          onClick={() => onSelectSlot(isSelected ? null : slot)}
          className={slotClasses}
        >
          <span
            aria-hidden="true"
            className={`w-4 shrink-0 text-center text-label-small tabular-nums ${
              isSelected ? '' : 'text-on-surface-variant'
            }`}
          >
            {slotNumber}
          </span>

          {isFilled ? (
            <>
              <span className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-extra-small bg-surface-container">
                {champion !== undefined && (
                  <img
                    src={champion.iconUrl}
                    alt=""
                    loading="lazy"
                    width={32}
                    height={32}
                    className={`h-8 w-8 rounded-extra-small object-cover ${
                      kind === 'ban' ? 'grayscale' : ''
                    }`}
                  />
                )}
                {kind === 'ban' && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-extra-small"
                  >
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-scrim/75 text-on-surface">
                      <Icon name="block" size={14} />
                    </span>
                  </span>
                )}
              </span>

              <span
                className={`min-w-0 flex-1 truncate text-label-large ${
                  isSelected
                    ? kind === 'ban'
                      ? 'line-through'
                      : ''
                    : kind === 'ban'
                      ? 'text-on-surface-variant line-through'
                      : 'text-on-surface'
                }`}
              >
                {displayName}
              </span>
            </>
          ) : (
            kind === 'ban' && (
              <Icon
                name="block"
                size={16}
                className="ml-auto shrink-0 opacity-70"
              />
            )
          )}
        </button>

        {isFilled && (
          <IconButton
            icon="close"
            label={`Clear ${teamName} ${kind} ${slotNumber}, ${displayName}`}
            title={`Clear ${displayName}`}
            onClick={() => onClearSlot(slot)}
            className="z-10 col-start-1 row-start-1 mr-1 justify-self-end"
          />
        )}
      </li>
    )
  }

  return (
    <Card variant="filled" className="min-w-0">
      <section className="min-w-0" aria-label={`${teamName} draft slots`}>
      <div className="flex min-w-0 items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-2.5 text-title-medium text-on-surface">
          <TeamMarker team={team} />
          <span className="min-w-0 truncate" title={teamName}>
            {teamName}
          </span>
        </h2>
        <span className="shrink-0 text-label-small text-on-surface-variant tabular-nums">
          {filledPicks}/5 picks · {filledBans}/5 bans
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 medium:grid-cols-2">
        <div className="min-w-0">
          <h3 className="text-label-large text-on-surface-variant">Picks</h3>
          <ul className="mt-2 flex flex-col gap-2">
            {SLOT_INDICES.map((index) => renderSlotButton('pick', index))}
          </ul>
        </div>

        <div className="min-w-0">
          <h3 className="text-label-large text-on-surface-variant">Bans</h3>
          <ul className="mt-2 flex flex-col gap-2">
            {SLOT_INDICES.map((index) => renderSlotButton('ban', index))}
          </ul>
        </div>
      </div>
      </section>
    </Card>
  )
}
