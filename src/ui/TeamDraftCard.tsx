import type { Ref } from 'react'
import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { Button } from './Button'
import { Icon } from './Icon'
import { TeamMarker } from './TeamMarker'
import { getDraftSlotClasses } from './draftSlotClasses'
import { getDraftSlotKeyAction } from './draftSlotKeyAction'
import type { DraftSlot, FiveSlots, SlotIndex, SlotKind } from './draftSlots'

export interface TeamDraftCardProps {
  team: Team
  teamName: string
  picks: FiveSlots
  bans: FiveSlots
  selectedSlot: DraftSlot | null
  selectedSlotButtonRef: Ref<HTMLButtonElement>
  championsById: ReadonlyMap<string, Champion>
  onSelectSlot: (slot: DraftSlot | null) => void
  onClearSlot: (slot: DraftSlot) => void
  onClearSelectedSlot: (slot: DraftSlot) => void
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

export function TeamDraftCard({
  team,
  teamName,
  picks,
  bans,
  selectedSlot,
  selectedSlotButtonRef,
  championsById,
  onSelectSlot,
  onClearSlot,
  onClearSelectedSlot,
}: TeamDraftCardProps) {
  const ownedSelectedSlot =
    selectedSlot !== null && selectedSlot.team === team ? selectedSlot : null
  const ownedSelectedChampionId =
    ownedSelectedSlot === null
      ? null
      : (ownedSelectedSlot.kind === 'pick' ? picks : bans)[
          ownedSelectedSlot.index
        ]
  const showHeaderClear =
    ownedSelectedSlot !== null && ownedSelectedChampionId !== null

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
    const numberClasses = isFilled
      ? 'absolute top-1 left-1 z-10 rounded-extra-small bg-scrim/75 px-1 text-label-small tabular-nums text-on-surface'
      : `w-4 shrink-0 text-center text-label-medium tabular-nums ${
          isSelected ? '' : 'text-on-surface-variant'
        }`

    return (
      <li
        key={`${kind}-${slotNumber}`}
        className="isolate grid min-w-0 items-center justify-items-center medium:justify-items-stretch"
      >
        <button
          type="button"
          aria-label={ariaLabel}
          title={ariaLabel}
          aria-pressed={isSelected}
          onClick={() => onSelectSlot(isSelected ? null : slot)}
          onKeyDown={(event) => {
            if (getDraftSlotKeyAction(event.key, isFilled) === 'clear') {
              event.preventDefault()
              onClearSlot(slot)
            }
          }}
          ref={isSelected ? selectedSlotButtonRef : undefined}
          className={slotClasses}
        >
          <span aria-hidden="true" className={numberClasses}>
            {slotNumber}
          </span>

          {isFilled ? (
            <span className="absolute inset-0 inline-flex h-full w-full items-center justify-center rounded-small bg-surface-container">
              {champion !== undefined && (
                <img
                  src={champion.iconUrl}
                  alt=""
                  loading="lazy"
                  width={56}
                  height={56}
                  className={`h-full w-full rounded-small object-cover ${
                    kind === 'ban' ? 'grayscale' : ''
                  }`}
                />
              )}
              {kind === 'ban' && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-small"
                >
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-scrim/75 text-on-surface">
                    <Icon name="block" size={14} />
                  </span>
                </span>
              )}
            </span>
          ) : (
            kind === 'ban' && (
              <Icon
                name="block"
                size={16}
                className="absolute right-1 bottom-1 opacity-40 medium:opacity-70"
              />
            )
          )}
        </button>
      </li>
    )
  }

  return (
    <section
      className={`min-w-0 ${team === 'team1' ? 'pr-2 medium:pr-3' : 'border-l border-outline-variant pl-2 medium:pl-3'}`}
      aria-label={`${teamName} draft slots`}
    >
      <div className="flex h-5 min-w-0 items-center justify-between gap-2">
        <h2 className="flex min-w-0 flex-1 items-center gap-1.5 text-title-small text-on-surface medium:gap-2">
          <TeamMarker team={team} />
          <span className="min-w-0 truncate" title={teamName}>
            {teamName}
          </span>
        </h2>
        {showHeaderClear && (
          <Button
            variant="text"
            aria-label={`Clear ${teamName} ${ownedSelectedSlot.kind} ${ownedSelectedSlot.index + 1}`}
            onClick={() => onClearSelectedSlot(ownedSelectedSlot)}
            className="-my-2.5 min-w-12 shrink-0 px-2"
          >
            Clear
          </Button>
        )}
      </div>

      <div className="mt-0.5 grid grid-cols-2 gap-2 medium:mt-1 medium:grid-cols-1 medium:gap-1">
        <div
          role="group"
          aria-label={`${teamName} picks`}
          className="min-w-0 expanded:flex expanded:items-center expanded:gap-2"
        >
          <h3 className="text-center text-label-small text-on-surface-variant medium:text-left expanded:w-9 expanded:shrink-0">
            Picks
          </h3>
          <ul className="mt-0.5 grid grid-cols-1 gap-1 medium:w-full medium:max-w-[18.5rem] medium:grid-cols-5 medium:gap-1 expanded:mt-0">
            {SLOT_INDICES.map((index) => renderSlotButton('pick', index))}
          </ul>
        </div>

        <div
          role="group"
          aria-label={`${teamName} bans`}
          className="min-w-0 expanded:flex expanded:items-center expanded:gap-2"
        >
          <h3 className="text-center text-label-small text-on-surface-variant medium:text-left expanded:w-9 expanded:shrink-0">
            Bans
          </h3>
          <ul className="mt-0.5 grid grid-cols-1 gap-1 medium:w-full medium:max-w-[18.5rem] medium:grid-cols-5 medium:gap-1 expanded:mt-0">
            {SLOT_INDICES.map((index) => renderSlotButton('ban', index))}
          </ul>
        </div>
      </div>
    </section>
  )
}
