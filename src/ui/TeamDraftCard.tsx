import type { Champion } from '../data/championParser'
import type { Team } from '../engine/types'
import { BanIcon, CloseIcon } from './DraftIcons'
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
  const isTeam1 = team === 'team1'
  const filledPicks = countFilled(picks)
  const filledBans = countFilled(bans)

  const cardBorderClass = isTeam1
    ? 'border-emerald-500/30 bg-slate-900/75'
    : 'border-amber-500/30 bg-slate-900/75'
  const dotClass = isTeam1 ? 'bg-emerald-400' : 'bg-amber-400'
  const teamHeadingClass = isTeam1 ? 'text-emerald-300' : 'text-amber-300'
  const selectedSlotClass = isTeam1
    ? 'border-emerald-400 bg-emerald-950/45 ring-2 ring-emerald-400/70 text-slate-50'
    : 'border-amber-400 bg-amber-950/45 ring-2 ring-amber-400/70 text-slate-50'
  const filledPickClass = isTeam1
    ? 'border-emerald-500/45 bg-slate-900 text-slate-100 hover:border-emerald-400/80'
    : 'border-amber-500/45 bg-slate-900 text-slate-100 hover:border-amber-400/80'
  const emptyHoverClass = isTeam1
    ? 'hover:border-emerald-400/60 hover:text-slate-200'
    : 'hover:border-amber-400/60 hover:text-slate-200'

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

    let slotClasses = `border-dashed border-slate-700/80 bg-slate-950/60 text-slate-400 ${emptyHoverClass}`
    if (isSelected) {
      slotClasses = selectedSlotClass
    } else if (isFilled) {
      slotClasses =
        kind === 'pick'
          ? filledPickClass
          : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-slate-500'
    }

    return (
      <li key={`${kind}-${slotNumber}`} className="relative">
        <button
          type="button"
          aria-label={ariaLabel}
          aria-pressed={isSelected}
          onClick={() => onSelectSlot(isSelected ? null : slot)}
          className={`flex w-full flex-col items-center rounded-xl border p-2 text-center transition focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none ${slotClasses}`}
        >
          <span className="self-start text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            {kind === 'pick' ? `P${slotNumber}` : `B${slotNumber}`}
          </span>

          <span
            className={`mt-1 flex items-center justify-center rounded-lg ${
              kind === 'pick' ? 'h-12 w-12' : 'h-9 w-9'
            } ${
              isFilled
                ? 'bg-slate-800'
                : 'border border-dashed border-slate-700/80 bg-slate-950/80'
            }`}
          >
            {champion !== undefined ? (
              <span className="relative inline-flex h-full w-full">
                <img
                  src={champion.iconUrl}
                  alt=""
                  width={kind === 'pick' ? 48 : 36}
                  height={kind === 'pick' ? 48 : 36}
                  className={`h-full w-full rounded-lg object-cover ${
                    kind === 'ban' ? 'grayscale contrast-90' : ''
                  }`}
                />
                {kind === 'ban' && (
                  <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-slate-950/55 text-slate-100">
                    <BanIcon className="h-5 w-5" />
                  </span>
                )}
              </span>
            ) : (
              <span
                aria-hidden="true"
                className="text-xs font-medium text-slate-600"
              >
                +
              </span>
            )}
          </span>

          <span
            className={`mt-1.5 w-full truncate text-[11px] font-medium ${
              isFilled
                ? kind === 'ban'
                  ? 'text-slate-300 line-through decoration-slate-500'
                  : 'text-slate-100'
                : 'text-slate-500'
            }`}
          >
            {displayName ?? 'Empty'}
          </span>
        </button>

        {isFilled && (
          <button
            type="button"
            aria-label={`Clear ${teamName} ${kind} ${slotNumber}, ${displayName}`}
            title={`Clear ${displayName}`}
            onClick={() => onClearSlot(slot)}
            className="absolute top-1 right-1 inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-700 bg-slate-950/90 text-slate-300 transition hover:border-slate-400 hover:bg-slate-800 hover:text-slate-50 focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:outline-none"
          >
            <CloseIcon className="h-3 w-3" />
          </button>
        )}
      </li>
    )
  }

  return (
    <section
      aria-label={`${teamName} draft slots`}
      className={`rounded-2xl border p-4 shadow-lg shadow-black/20 ${cardBorderClass}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          className={`flex items-center gap-2 truncate text-base font-semibold ${teamHeadingClass}`}
        >
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`}
          />
          <span className="truncate">{teamName}</span>
        </h2>
        <span className="shrink-0 text-xs text-slate-400">
          {filledPicks}/5 picks · {filledBans}/5 bans
        </span>
      </div>

      <div className="mt-3">
        <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
          Picks
        </p>
        <ul className="mt-1.5 grid grid-cols-5 gap-2">
          {SLOT_INDICES.map((index) => renderSlotButton('pick', index))}
        </ul>
      </div>

      <div className="mt-3">
        <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
          Bans
        </p>
        <ul className="mt-1.5 grid grid-cols-5 gap-2">
          {SLOT_INDICES.map((index) => renderSlotButton('ban', index))}
        </ul>
      </div>
    </section>
  )
}
