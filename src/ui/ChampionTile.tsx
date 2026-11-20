import type { Champion } from '../data/championParser'

export interface ChampionTileProps {
  champion: Champion
}

export function ChampionTile({ champion }: ChampionTileProps) {
  return (
    <li className="flex flex-col items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 p-3 text-center transition-colors hover:border-slate-700 hover:bg-slate-900">
      <img
        src={champion.iconUrl}
        alt={champion.name}
        loading="lazy"
        width={64}
        height={64}
        className="h-16 w-16 rounded-md bg-slate-800 object-cover"
      />
      <span className="w-full truncate text-xs font-medium text-slate-200">
        {champion.name}
      </span>
    </li>
  )
}
