import { describe, expect, it } from 'vitest'
import {
  beastMasterEligibility,
  beastMasterForm,
  beastMasterForms,
  findFamiliarForm,
  findFamiliarForms,
  getCreatureTemplate,
  pactChainForms,
  searchCreatureTemplates,
} from './creatureLibrary.ts'

describe('creature library', () => {
  it('includes every 2014 Find Familiar form and Pact of the Chain extra with SRD source data', () => {
    expect(findFamiliarForms().map((row) => row.id)).toEqual([
      'bat',
      'cat',
      'crab',
      'frog',
      'hawk',
      'lizard',
      'octopus',
      'owl',
      'poisonous-snake',
      'quipper',
      'rat',
      'raven',
      'sea-horse',
      'spider',
      'weasel',
    ])
    expect(pactChainForms().map((row) => row.id)).toEqual(['imp', 'pseudodragon', 'quasit', 'sprite'])
    const owl = findFamiliarForm('owl')
    expect(owl?.ac).toBe(11)
    expect(owl?.maxHp).toBe(1)
    expect(owl?.speeds.fly).toBe(60)
    expect(owl?.source).toBe('SRD 5.1')
    expect(owl?.license).toBe('CC BY 4.0')
    expect(findFamiliarForm('imp')).toBeNull()
  })

  it('returns copies so editing a lookup cannot change the stored template', () => {
    const first = getCreatureTemplate('wolf')
    expect(first).not.toBeNull()
    if (!first) return
    first.ac = 99
    first.maxHp = 1
    first.attacks[0]!.damage = '99'
    const second = getCreatureTemplate('wolf')
    expect(second?.ac).toBe(13)
    expect(second?.maxHp).toBe(11)
    expect(second?.attacks[0]?.damage).toBe('2d4+2')
  })

  it('searches eligible creatures and keeps official categories separate', () => {
    const familiarHits = searchCreatureTemplates('owl', 'find-familiar')
    expect(familiarHits.map((row) => row.id)).toEqual(['owl'])
    expect(searchCreatureTemplates('imp', 'find-familiar')).toEqual([])
    expect(searchCreatureTemplates('imp', 'pact-of-the-chain').map((row) => row.id)).toEqual(['imp'])
    expect(searchCreatureTemplates('wolf', 'beast-master').map((row) => row.id)).toEqual(['wolf', 'giant-wolf-spider'])
    expect(searchCreatureTemplates('wolf', 'find-familiar')).toEqual([])
  })

  it('refuses bears and Large fliers for 2014 Beast Master, and allows a legal fly speed', () => {
    const blackBear = getCreatureTemplate('black-bear')!
    const brownBear = getCreatureTemplate('brown-bear')!
    const giantBat = getCreatureTemplate('giant-bat')!
    const hawk = getCreatureTemplate('hawk')!
    expect(beastMasterEligibility(blackBear).eligible).toBe(false)
    expect(beastMasterEligibility(blackBear).reasons.join(' ')).toMatch(/CR 1\/4/)
    expect(beastMasterEligibility(brownBear).eligible).toBe(false)
    expect(beastMasterEligibility(brownBear).reasons.join(' ')).toMatch(/Medium or smaller/)
    expect(beastMasterEligibility(giantBat).eligible).toBe(false)
    expect(beastMasterEligibility(hawk).eligible).toBe(true)
    expect(beastMasterEligibility(hawk).flySpeedAllowed).toBe(true)
    expect(beastMasterForm('black-bear')).toBeNull()
    expect(beastMasterForm('hawk')?.flySpeed).toBe(true)
    expect(beastMasterForms().some((row) => row.id === 'black-bear' || row.id === 'brown-bear')).toBe(false)
    expect(searchCreatureTemplates('bear', 'beast-master')).toEqual([])
    const shown = searchCreatureTemplates('bear', 'beast-master', { includeIneligible: true })
    expect(shown.map((row) => row.id).sort()).toEqual(['black-bear', 'brown-bear'])
    expect(searchCreatureTemplates('imp', 'beast-master', { includeIneligible: true })).toEqual([])
    const swarm = getCreatureTemplate('swarm-of-rats')!
    expect(beastMasterEligibility(swarm).eligible).toBe(false)
    expect(beastMasterEligibility(swarm).reasons.join(' ')).toMatch(/swarm/i)
  })
})
