import { normalizeChampionName } from './championName'

export type ChampionRole = 'Top' | 'Jungle' | 'Mid' | 'Bot' | 'Support'

export const CHAMPION_ROLES: readonly ChampionRole[] = [
  'Top',
  'Jungle',
  'Mid',
  'Bot',
  'Support',
]

// Hand-written map of League of Legends champions to their usual pro/standard roles.
// Keys are Data Dragon champion IDs (aliases such as "Wukong" -> "MonkeyKing" are also indexed).
const CHAMPION_USUAL_ROLES: Readonly<Record<string, readonly ChampionRole[]>> =
  {
    Aatrox: ['Top'],
    Ahri: ['Mid'],
    Akali: ['Mid', 'Top'],
    Akshan: ['Mid', 'Top'],
    Alistar: ['Support'],
    Ambessa: ['Top'],
    Amumu: ['Jungle', 'Support'],
    Anivia: ['Mid'],
    Annie: ['Mid', 'Support'],
    Aphelios: ['Bot'],
    Ashe: ['Bot', 'Support'],
    AurelionSol: ['Mid'],
    Aurora: ['Mid', 'Top'],
    Azir: ['Mid'],
    Bard: ['Support'],
    Belveth: ['Jungle'],
    Blitzcrank: ['Support'],
    Brand: ['Jungle', 'Support'],
    Braum: ['Support'],
    Briar: ['Jungle'],
    Caitlyn: ['Bot'],
    Camille: ['Top', 'Support'],
    Cassiopeia: ['Mid', 'Top'],
    Chogath: ['Top'],
    Corki: ['Mid', 'Bot'],
    Darius: ['Top'],
    Diana: ['Jungle', 'Mid'],
    Draven: ['Bot'],
    DrMundo: ['Top'],
    Ekko: ['Jungle', 'Mid'],
    Elise: ['Jungle', 'Support'],
    Evelynn: ['Jungle'],
    Ezreal: ['Bot'],
    Fiddlesticks: ['Jungle'],
    Fiora: ['Top'],
    Fizz: ['Mid'],
    Galio: ['Mid', 'Support'],
    Gangplank: ['Top'],
    Garen: ['Top'],
    Gnar: ['Top'],
    Gragas: ['Top', 'Jungle'],
    Graves: ['Jungle'],
    Gwen: ['Top'],
    Hecarim: ['Jungle'],
    Heimerdinger: ['Support', 'Mid'],
    Hwei: ['Mid', 'Support'],
    Illaoi: ['Top'],
    Irelia: ['Top', 'Mid'],
    Ivern: ['Jungle'],
    Janna: ['Support'],
    JarvanIV: ['Jungle'],
    Jax: ['Top'],
    Jayce: ['Top', 'Mid'],
    Jhin: ['Bot'],
    Jinx: ['Bot'],
    Kaisa: ['Bot'],
    Kalista: ['Bot'],
    Karma: ['Support', 'Mid'],
    Karthus: ['Jungle'],
    Kassadin: ['Mid'],
    Katarina: ['Mid'],
    Kayle: ['Top'],
    Kayn: ['Jungle'],
    Kennen: ['Top'],
    Khazix: ['Jungle'],
    Kindred: ['Jungle'],
    Kled: ['Top'],
    KogMaw: ['Bot'],
    KSante: ['Top'],
    Leblanc: ['Mid'],
    LeeSin: ['Jungle'],
    Leona: ['Support'],
    Lillia: ['Jungle'],
    Lissandra: ['Mid'],
    Lucian: ['Bot', 'Mid'],
    Lulu: ['Support'],
    Lux: ['Support', 'Mid'],
    Malphite: ['Top'],
    Malzahar: ['Mid'],
    Maokai: ['Jungle', 'Support'],
    MasterYi: ['Jungle'],
    Mel: ['Mid', 'Support'],
    Milio: ['Support'],
    MissFortune: ['Bot'],
    MonkeyKing: ['Jungle'],
    Mordekaiser: ['Top'],
    Morgana: ['Support', 'Jungle'],
    Naafiri: ['Mid', 'Jungle'],
    Nami: ['Support'],
    Nasus: ['Top'],
    Nautilus: ['Support'],
    Neeko: ['Mid', 'Support'],
    Nidalee: ['Jungle'],
    Nilah: ['Bot'],
    Nocturne: ['Jungle'],
    Nunu: ['Jungle'],
    Olaf: ['Top', 'Jungle'],
    Orianna: ['Mid'],
    Ornn: ['Top'],
    Pantheon: ['Jungle', 'Support'],
    Poppy: ['Jungle', 'Support', 'Top'],
    Pyke: ['Support'],
    Qiyana: ['Jungle', 'Mid'],
    Quinn: ['Top'],
    Rakan: ['Support'],
    Rammus: ['Jungle'],
    RekSai: ['Jungle', 'Top'],
    Rell: ['Support'],
    Renata: ['Support'],
    Renekton: ['Top'],
    Rengar: ['Jungle'],
    Riven: ['Top'],
    Rumble: ['Top'],
    Ryze: ['Mid'],
    Samira: ['Bot'],
    Sejuani: ['Jungle'],
    Senna: ['Support', 'Bot'],
    Seraphine: ['Support', 'Bot'],
    Sett: ['Top'],
    Shaco: ['Jungle', 'Support'],
    Shen: ['Top', 'Support'],
    Shyvana: ['Jungle'],
    Singed: ['Top'],
    Sion: ['Top'],
    Sivir: ['Bot'],
    Skarner: ['Jungle'],
    Smolder: ['Bot', 'Mid'],
    Sona: ['Support'],
    Soraka: ['Support'],
    Swain: ['Support', 'Mid'],
    Sylas: ['Mid'],
    Syndra: ['Mid'],
    TahmKench: ['Support', 'Top'],
    Taliyah: ['Mid', 'Jungle'],
    Talon: ['Jungle', 'Mid'],
    Taric: ['Support'],
    Teemo: ['Top'],
    Thresh: ['Support'],
    Tristana: ['Bot', 'Mid'],
    Trundle: ['Jungle', 'Top'],
    Tryndamere: ['Top'],
    TwistedFate: ['Mid', 'Top'],
    Twitch: ['Bot'],
    Udyr: ['Top', 'Jungle'],
    Urgot: ['Top'],
    Varus: ['Bot'],
    Vayne: ['Bot', 'Top'],
    Veigar: ['Mid'],
    Velkoz: ['Support', 'Mid'],
    Vex: ['Mid'],
    Vi: ['Jungle'],
    Viego: ['Jungle'],
    Viktor: ['Mid'],
    Vladimir: ['Mid', 'Top'],
    Volibear: ['Top', 'Jungle'],
    Warwick: ['Top', 'Jungle'],
    Xayah: ['Bot'],
    Xerath: ['Support', 'Mid'],
    XinZhao: ['Jungle'],
    Yasuo: ['Mid', 'Top'],
    Yone: ['Mid', 'Top'],
    Yorick: ['Top'],
    Yunara: ['Bot'],
    Yuumi: ['Support'],
    Zaahen: ['Top'],
    Zac: ['Top', 'Jungle'],
    Zed: ['Mid', 'Jungle'],
    Zeri: ['Bot'],
    Ziggs: ['Bot', 'Mid'],
    Zilean: ['Support', 'Mid'],
    Zoe: ['Mid'],
    Zyra: ['Jungle', 'Support'],
  }

// Display-name aliases whose normalized form differs from the Data Dragon ID.
const CHAMPION_DISPLAY_ALIASES: Readonly<Record<string, string>> = {
  Wukong: 'MonkeyKing',
  'Renata Glasc': 'Renata',
  'Nunu & Willump': 'Nunu',
}

const ROLES_BY_NORMALIZED_KEY = buildRoleLookup()

function buildRoleLookup(): ReadonlyMap<string, readonly ChampionRole[]> {
  const lookup = new Map<string, readonly ChampionRole[]>()

  for (const [championId, roles] of Object.entries(CHAMPION_USUAL_ROLES)) {
    lookup.set(normalizeChampionName(championId), roles)
  }

  for (const [alias, canonicalId] of Object.entries(CHAMPION_DISPLAY_ALIASES)) {
    const roles = CHAMPION_USUAL_ROLES[canonicalId]
    if (roles !== undefined) {
      lookup.set(normalizeChampionName(alias), roles)
    }
  }

  return lookup
}

export function getApproximateChampionRoles(
  championIdOrName: string | null | undefined,
  fallbackName?: string | null,
): readonly ChampionRole[] {
  if (championIdOrName !== undefined && championIdOrName !== null) {
    const direct = ROLES_BY_NORMALIZED_KEY.get(
      normalizeChampionName(championIdOrName),
    )
    if (direct !== undefined) {
      return direct
    }
  }

  if (fallbackName !== undefined && fallbackName !== null) {
    const fromFallback = ROLES_BY_NORMALIZED_KEY.get(
      normalizeChampionName(fallbackName),
    )
    if (fromFallback !== undefined) {
      return fromFallback
    }
  }

  return []
}

export function formatApproxRolesLabel(roles: readonly ChampionRole[]): string {
  if (roles.length === 0) {
    return ''
  }

  return `${roles.join(' · ')} (approx.)`
}
