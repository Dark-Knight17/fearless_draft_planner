import type { Champion } from '../data/championParser'
import { ChampionTile } from './ChampionTile'

export interface ChampionGridProps {
  champions: readonly Champion[]
}

export function ChampionGrid({ champions }: ChampionGridProps) {
  return (
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 xl:grid-cols-10">
      {champions.map((champion) => (
        <ChampionTile key={champion.id} champion={champion} />
      ))}
    </ul>
  )
}
