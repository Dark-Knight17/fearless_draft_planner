import { describe, expect, it } from 'vitest'
import {
  CHAMPION_ROLES,
  formatApproxRolesLabel,
  getApproximateChampionRoles,
} from './championRoles'

describe('championRoles fallback map', () => {
  it('resolves usual roles from both Data Dragon IDs and display names, including aliases and punctuation', () => {
    expect(CHAMPION_ROLES).toEqual(['Top', 'Jungle', 'Mid', 'Bot', 'Support'])
    expect(getApproximateChampionRoles('Ornn')).toEqual(['Top'])
    expect(getApproximateChampionRoles('LeeSin')).toEqual(['Jungle'])
    expect(getApproximateChampionRoles('Lee Sin')).toEqual(['Jungle'])
    expect(getApproximateChampionRoles('MonkeyKing')).toEqual(['Jungle'])
    expect(getApproximateChampionRoles('Wukong')).toEqual(['Jungle'])
    expect(getApproximateChampionRoles("Kai'Sa")).toEqual(['Bot'])
    expect(getApproximateChampionRoles('Renata Glasc')).toEqual(['Support'])
    expect(getApproximateChampionRoles('K\'Sante')).toEqual(['Top'])
  })

  it('returns multiple roles for flex champions and empty array for unknown invented names', () => {
    expect(getApproximateChampionRoles('Gragas')).toEqual(['Top', 'Jungle'])
    expect(getApproximateChampionRoles('Taliyah')).toEqual(['Mid', 'Jungle'])
    expect(getApproximateChampionRoles('InventedHero99')).toEqual([])
    expect(getApproximateChampionRoles(null, 'Ahri')).toEqual(['Mid'])
  })

  it('labels approximate roles with "(approx.)"', () => {
    expect(formatApproxRolesLabel(['Mid'])).toBe('Mid (approx.)')
    expect(formatApproxRolesLabel(['Top', 'Mid'])).toBe('Top · Mid (approx.)')
    expect(formatApproxRolesLabel([])).toBe('')
  })
})
