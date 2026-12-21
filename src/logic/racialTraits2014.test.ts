import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { RACE_TRAITS_2014, RACE_TRAITS_2014_SRD, racialTraitDefinition2014 } from '../data/racialTraits2014.ts'
import { RACIAL_FEATURE_SUMMARIES_2014 } from '../data/racialFeatureSummaries2014.ts'
import { raceCatalog } from '../data/raceCatalog.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { applyRacialSelection, clearAppliedRaceBenefits, revalidateAppliedRace, validateRacialApplication } from './racialTraits2014.ts'
import { calculatedSpeed } from './calculations.ts'
import { sourcesForLanguage, sourcesForSkill, sourcesForTool } from './skillProficiencySources.ts'

function character() {
  return createBlankCharacter({
    name: 'Kael',
    race: 'Human',
    className: 'Fighter',
    subclass: '',
    level: 1,
  })
}

describe('2014 racial traits', () => {
  it('keeps SRD attribution separate while supporting the 2014 Drow entry', () => {
    expect(RACE_TRAITS_2014_SRD.map((race) => race.id)).toContain('dragonborn')
    expect(RACE_TRAITS_2014_SRD.map((race) => race.id)).toContain('half-elf')
    expect(racialTraitDefinition2014('variant-human')?.source).toBe("Player's Handbook (2014)")
    expect(RACE_TRAITS_2014_SRD.map((race) => race.id)).not.toContain('dark-elf')
    expect(racialTraitDefinition2014('dark-elf')?.darkvisionFeet).toBe(120)
  })

  it('supports Variant Human ability choices, skill proficiency and a recorded bonus feat', () => {
    const result = applyRacialSelection(character(), RULESET_2014_5E, {
      raceId: 'variant-human',
      choices: {
        'ability-increases': ['str', 'cha'],
        'skill-proficiency': ['perception'],
        'bonus-feat': ['actor'],
        'bonus-feat-ability': ['cha'],
        'extra-language': ['elvish'],
      },
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.abilities.str).toBe(11)
    expect(result.state.abilities.dex).toBe(10)
    expect(result.state.abilities.cha).toBe(12)
    expect(sourcesForSkill(result.state, 'perception')).toEqual(['race:variant-human'])
    expect(result.state.feats).toContainEqual(expect.objectContaining({
      featId: 'actor', name: 'Actor', level: 1, abilityIncrease: 'cha',
    }))
    expect(result.state.racialFeatureIds).toContain('variant-human-feat')
    expect(result.state.racialDarkvisionFeet).toBe(0)
    expect(result.state.racialSpeedFeet).toBe(30)
    expect(sourcesForLanguage(result.state, 'elvish')).toEqual(['race:variant-human'])
  })

  it('retains the standard Human additional-language trait for Variant Human', () => {
    const variantHuman = racialTraitDefinition2014('variant-human')
    expect(variantHuman?.languages).toEqual(['common'])
    expect(variantHuman?.choices.map((choice) => choice.id)).toEqual([
      'ability-increases', 'skill-proficiency', 'bonus-feat', 'extra-language',
    ])
    const result = applyRacialSelection(character(), RULESET_2014_5E, {
      raceId: 'variant-human',
      choices: {
        'ability-increases': ['str', 'dex'],
        'skill-proficiency': ['perception'],
        'bonus-feat': ['actor'],
        'bonus-feat-ability': ['cha'],
        'extra-language': ['elvish'],
      },
    })
    expect(result.ok).toBe(true)
    if (result.ok) expect(sourcesForLanguage(result.state, 'elvish')).toEqual(['race:variant-human'])
  })

  it('revalidates and removes the Variant Human bonus feat cleanly when the race changes', () => {
    const variant = applyRacialSelection(character(), RULESET_2014_5E, {
      raceId: 'variant-human',
      choices: {
        'ability-increases': ['str', 'dex'],
        'skill-proficiency': ['perception'],
        'bonus-feat': ['actor'],
        'bonus-feat-ability': ['cha'],
        'extra-language': ['elvish'],
      },
    })
    expect(variant.ok).toBe(true)
    if (!variant.ok) return
    const revalidated = revalidateAppliedRace(variant.state, RULESET_2014_5E)
    expect(revalidated.ok).toBe(true)
    if (!revalidated.ok) return
    expect(revalidated.state.feats?.filter((feat) => feat.origin === 'race')).toHaveLength(1)
    const changed = applyRacialSelection(revalidated.state, RULESET_2014_5E, {
      raceId: 'human',
      choices: { 'extra-language': ['elvish'] },
    })
    expect(changed.ok).toBe(true)
    if (changed.ok) {
      expect(changed.state.feats?.some((feat) => feat.featId === 'actor')).toBe(false)
      expect(changed.state.abilities.cha).toBe(11)
    }
  })

  it('clears structured racial benefits when switching to a custom or unsupported race', () => {
    const variant = applyRacialSelection(character(), RULESET_2014_5E, {
      raceId: 'variant-human',
      choices: {
        'ability-increases': ['str', 'dex'],
        'skill-proficiency': ['perception'],
        'bonus-feat': ['actor'],
        'bonus-feat-ability': ['cha'],
        'extra-language': ['elvish'],
      },
    })
    expect(variant.ok).toBe(true)
    if (!variant.ok) return
    const cleared = clearAppliedRaceBenefits(variant.state)
    expect(cleared.abilities).toEqual(cleared.baseAbilityScores)
    expect(cleared.racialAbilityBonuses).toEqual({})
    expect(cleared.racialFeatureIds).toEqual([])
    expect(cleared.racialSpeedFeet).toBeUndefined()
    expect(cleared.feats?.some((feat) => feat.featId === 'actor')).toBe(false)
    expect(sourcesForSkill(cleared, 'perception')).toEqual([])
    expect(cleared.originSelections?.raceId).toBeNull()
  })

  it('validates Variant Human feat prerequisites and required feat choices', () => {
    const missingFeatAbility = validateRacialApplication(character(), RULESET_2014_5E, {
      raceId: 'variant-human',
      choices: { 'ability-increases': ['str', 'dex'], 'skill-proficiency': ['perception'], 'bonus-feat': ['actor'] },
    })
    expect(missingFeatAbility.join(' ')).toContain("choose an eligible ability for Actor's +1 increase")

    const prerequisite = validateRacialApplication(character(), RULESET_2014_5E, {
      raceId: 'variant-human',
      choices: {
        'ability-increases': ['str', 'dex'], 'skill-proficiency': ['perception'],
        'bonus-feat': ['defensive-duelist'], 'bonus-feat-ability': ['dex'],
      },
    })
    expect(prerequisite.join(' ')).toContain('requires DEX 13')

    const manualChoices = validateRacialApplication(character(), RULESET_2014_5E, {
      raceId: 'variant-human',
      choices: {
        'ability-increases': ['str', 'dex'], 'skill-proficiency': ['perception'],
        'bonus-feat': ['magic-initiate'],
      },
    })
    expect(manualChoices.join(' ')).toContain('requires additional choices to be recorded')
  })

  it('persists selected racial walking speed for sheet calculations', () => {
    const woodElf = applyRacialSelection(character(), RULESET_2014_5E, { raceId: 'wood-elf' })
    expect(woodElf.ok).toBe(true)
    if (woodElf.ok) {
      expect(woodElf.state.racialSpeedFeet).toBe(35)
      expect(calculatedSpeed(woodElf.state, RULESET_2014_5E)).toBe(35)
    }
    const hillDwarf = applyRacialSelection(character(), RULESET_2014_5E, {
      raceId: 'hill-dwarf',
      choices: { 'dwarf-tool': ['smiths-tools'] },
    })
    expect(hillDwarf.ok).toBe(true)
    if (hillDwarf.ok) {
      expect(hillDwarf.state.racialSpeedFeet).toBe(25)
      expect(calculatedSpeed(hillDwarf.state, RULESET_2014_5E)).toBe(25)
    }
  })

  it('records Tiefling and Forest Gnome innate magic with the correct ability', () => {
    const tiefling = applyRacialSelection(character(), RULESET_2014_5E, { raceId: 'tiefling' })
    expect(tiefling.ok).toBe(true)
    if (tiefling.ok) {
      expect(tiefling.state.racialGrantedCantripIds).toEqual(['thaumaturgy'])
      expect(tiefling.state.racialSpellcastingAbility).toBe('cha')
      expect(tiefling.state.racialSpellGrants).toEqual([
        { spellId: 'hellish-rebuke', spellLevel: 2, minimumLevel: 3, usesPerLongRest: 1 },
        { spellId: 'darkness', spellLevel: 2, minimumLevel: 5, usesPerLongRest: 1 },
      ])
    }

    const gnome = applyRacialSelection(character(), RULESET_2014_5E, { raceId: 'forest-gnome' })
    expect(gnome.ok).toBe(true)
    if (gnome.ok) {
      expect(gnome.state.racialGrantedCantripIds).toEqual(['minor-illusion'])
      expect(gnome.state.racialSpellcastingAbility).toBe('int')
      expect(gnome.state.racialSpellGrants).toEqual([])
    }
  })

  it('clears old innate spells and usage when the race changes', () => {
    const tiefling = applyRacialSelection(character(), RULESET_2014_5E, { raceId: 'tiefling' })
    expect(tiefling.ok).toBe(true)
    if (!tiefling.ok) return
    const used = { ...tiefling.state, racialSpellUses: { 'hellish-rebuke': 1 } }
    const human = applyRacialSelection(used, RULESET_2014_5E, { raceId: 'human', choices: { 'extra-language': ['elvish'] } })
    expect(human.ok, human.ok ? '' : human.errors.join('; ')).toBe(true)
    if (!human.ok) return
    expect(human.state.racialSpellGrants).toEqual([])
    expect(human.state.racialSpellUses).toEqual({})
    expect(human.state.racialSpellcastingAbility).toBeUndefined()
  })

  it('blocks racial ability increases that exceed the 2014 score maximum', () => {
    const base = character()
    const highStrength = {
      ...base,
      abilities: { ...base.abilities, str: 19 },
      baseAbilityScores: { ...(base.baseAbilityScores ?? base.abilities), str: 19 },
    }
    const result = applyRacialSelection(highStrength, RULESET_2014_5E, {
      raceId: 'dragonborn',
      choices: { 'draconic-ancestry': ['black'] },
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.join(' ')).toContain('Strength')
  })

  it('applies Drow ability bonuses, darkvision and Dancing Lights', () => {
    const result = applyRacialSelection(character(), RULESET_2014_5E, { raceId: 'dark-elf' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.abilities.dex).toBe(12)
    expect(result.state.abilities.cha).toBe(11)
    expect(result.state.racialDarkvisionFeet).toBe(120)
    expect(result.state.racialGrantedCantripIds).toEqual(['dancing-lights'])
    expect(result.state.racialSpellcastingAbility).toBe('cha')
    expect(result.state.racialSpellGrants).toEqual([
      { spellId: 'faerie-fire', spellLevel: 1, minimumLevel: 3, usesPerLongRest: 1 },
      { spellId: 'darkness', spellLevel: 2, minimumLevel: 5, usesPerLongRest: 1 },
    ])
  })

  it('applies Hill Dwarf ability bonuses once and recalculates from base when race changes', () => {
    const base = character()
    const first = applyRacialSelection(base, RULESET_2014_5E, {
      raceId: 'hill-dwarf',
      choices: { 'dwarf-tool': ['smiths-tools'] },
    })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.state.abilities.con).toBe(12)
    expect(first.state.abilities.wis).toBe(11)
    expect(first.state.racialSpeedFeet).toBe(25)
    expect(sourcesForTool(first.state, 'smiths-tools')).toEqual(['race:hill-dwarf'])

    const changed = applyRacialSelection(first.state, RULESET_2014_5E, { raceId: 'wood-elf' })
    expect(changed.ok).toBe(true)
    if (changed.ok) {
      expect(changed.state.abilities.con).toBe(10)
      expect(changed.state.abilities.dex).toBe(12)
      expect(changed.state.abilities.wis).toBe(11)
      expect(changed.state.racialFeatureIds).toContain('mask-of-the-wild')
      expect(changed.state.racialDamageResistance).toBeUndefined()
      expect(sourcesForTool(changed.state, 'smiths-tools')).toEqual([])
    }
  })

  it('grants Rock Gnomes Tinkers tools proficiency', () => {
    const result = applyRacialSelection(character(), RULESET_2014_5E, { raceId: 'rock-gnome' })
    expect(result.ok).toBe(true)
    if (result.ok) expect(sourcesForTool(result.state, 'tinkers-tools')).toEqual(['race:rock-gnome'])
  })

  it('applies poison damage resistance to Dwarves and Stout Halflings', () => {
    const dwarf = applyRacialSelection(character(), RULESET_2014_5E, { raceId: 'hill-dwarf', choices: { 'dwarf-tool': ['smiths-tools'] } })
    const halfling = applyRacialSelection(character(), RULESET_2014_5E, { raceId: 'stout-halfling' })
    expect(dwarf.ok).toBe(true)
    expect(halfling.ok).toBe(true)
    if (dwarf.ok) expect(dwarf.state.racialDamageResistance).toBe('poison')
    if (halfling.ok) expect(halfling.state.racialDamageResistance).toBe('poison')
  })

  it('requires the Dragonborn ancestry choice and stores the selection', () => {
    expect(validateRacialApplication(character(), RULESET_2014_5E, { raceId: 'dragonborn' }))
      .toContain('Dragonborn: Choose your draconic ancestry requires exactly 1 selection(s).')
    const result = applyRacialSelection(character(), RULESET_2014_5E, {
      raceId: 'dragonborn',
      choices: { 'draconic-ancestry': ['bronze'] },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.abilities.str).toBe(12)
      expect(result.state.abilities.cha).toBe(11)
      expect(result.state.originChoiceSelections?.race?.['draconic-ancestry']).toEqual(['bronze'])
      expect(result.state.racialFeatureIds).toContain('breath-weapon')
      expect(result.state.racialDamageResistance).toBe('lightning')
      expect(result.state.racialBreathWeapon).toEqual({ damageType: 'lightning', shape: 'line', lengthFeet: 30, widthFeet: 5 })
    }
  })

  it('applies Half-Elf flexible ability increases and two selected skills', () => {
    const result = applyRacialSelection(character(), RULESET_2014_5E, {
      raceId: 'half-elf',
      choices: {
        'ability-increases': ['dex', 'wis'],
        'skill-versatility': ['arcana', 'stealth'],
        'extra-language': ['undercommon'],
      },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.abilities.cha).toBe(12)
      expect(result.state.abilities.dex).toBe(11)
      expect(result.state.abilities.wis).toBe(11)
      expect(sourcesForSkill(result.state, 'arcana')).toEqual(['race:half-elf'])
      expect(sourcesForSkill(result.state, 'stealth')).toEqual(['race:half-elf'])
      expect(sourcesForLanguage(result.state, 'undercommon')).toEqual(['race:half-elf'])
    }
  })

  it('rejects repeated Half-Elf ability increases and already-known language choices', () => {
    const base = character()
    base.languages = ['common', 'elvish', 'dwarvish']
    const result = applyRacialSelection(base, RULESET_2014_5E, {
      raceId: 'half-elf',
      choices: {
        'ability-increases': ['dex', 'dex'],
        'skill-versatility': ['arcana', 'stealth'],
        'extra-language': ['dwarvish'],
      },
    })
    expect(result.ok).toBe(false)
  })

  it('offers a Wizard cantrip for High Elf and keeps 2024 rules separate', () => {
    const result = applyRacialSelection(character(), RULESET_2014_5E, {
      raceId: 'high-elf',
      choices: { 'extra-language': ['gnomish'], 'wizard-cantrip': ['mage-hand'] },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.originChoiceSelections?.race?.['wizard-cantrip']).toEqual(['mage-hand'])
      expect(result.state.racialGrantedCantripIds).toContain('mage-hand')
    }
    expect(applyRacialSelection(character(), RULESET_2024_5E, { raceId: 'human' }).ok).toBe(false)
  })

  it('revalidates fixed racial skill grants against later class choices', () => {
    const first = applyRacialSelection(character(), RULESET_2014_5E, {
      raceId: 'high-elf',
      choices: { 'extra-language': ['gnomish'], 'wizard-cantrip': ['mage-hand'] },
      replacements: { skills: { perception: 'investigation' } },
    })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const laterClassChoice = {
      ...first.state,
      skillProficiency: { ...first.state.skillProficiency, perception: true },
      skillProficiencySources: { ...(first.state.skillProficiencySources ?? {}), perception: ['class:fighter-skills'] },
    }
    const checked = revalidateAppliedRace(laterClassChoice, RULESET_2014_5E)
    expect(checked.ok).toBe(true)
    if (checked.ok) {
      expect(checked.state.skillProficiency.perception).toBe(true)
      expect(checked.state.skillProficiency.investigation).toBe(true)
      expect(sourcesForSkill(checked.state, 'investigation')).toEqual(['race:high-elf'])
    }
  })

  it('blocks finalisation when a later class choice duplicates a racial skill without an alternative', () => {
    const first = applyRacialSelection(character(), RULESET_2014_5E, {
      raceId: 'high-elf',
      choices: { 'extra-language': ['gnomish'], 'wizard-cantrip': ['mage-hand'] },
    })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const laterClassChoice = {
      ...first.state,
      skillProficiency: { ...first.state.skillProficiency, perception: true },
      skillProficiencySources: { ...(first.state.skillProficiencySources ?? {}), perception: ['class:fighter-skills'] },
    }
    expect(revalidateAppliedRace(laterClassChoice, RULESET_2014_5E).ok).toBe(false)
  })

  it('requires and applies a replacement for a fixed racial language already known', () => {
    const base = character()
    base.languages = ['common']
    const input = { raceId: 'hill-dwarf', choices: { 'dwarf-tool': ['smiths-tools'] } }
    expect(validateRacialApplication(base, RULESET_2014_5E, input))
      .toContain('Hill Dwarf: common is already known; choose a different language.')
    const result = applyRacialSelection(base, RULESET_2014_5E, {
      ...input,
      replacements: { languages: { common: 'abyssal' } },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.languages).toContain('abyssal')
      expect(result.state.languages).toContain('dwarvish')
      expect(result.state.languages).toContain('common')
      expect(sourcesForLanguage(result.state, 'abyssal')).toEqual(['race:hill-dwarf'])
    }
  })

  it('requires a replacement for a fixed racial skill that is already proficient', () => {
    const base = character()
    base.skillProficiency.perception = true
    expect(validateRacialApplication(base, RULESET_2014_5E, { raceId: 'high-elf', choices: {
      'extra-language': ['gnomish'], 'wizard-cantrip': ['mage-hand'],
    } })).toContain('High Elf: perception is already proficient; choose a different skill.')
    const result = applyRacialSelection(base, RULESET_2014_5E, {
      raceId: 'high-elf',
      choices: { 'extra-language': ['gnomish'], 'wizard-cantrip': ['mage-hand'] },
      replacements: { skills: { perception: 'investigation' } },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(sourcesForSkill(result.state, 'investigation')).toEqual(['race:high-elf'])
      expect(result.state.skillProficiency.perception).toBe(true)
    }
  })
 
  it('keeps every 2014 creation race structurally defined and every trait presentable', () => {
    const creationRaceIds = raceCatalog(RULESET_2014_5E).map((race) => race.id)
    const traitIds = RACE_TRAITS_2014.map((race) => race.id)
    expect(traitIds.sort()).toEqual(creationRaceIds.sort())

    const summaryIds = new Set(RACIAL_FEATURE_SUMMARIES_2014.map((feature) => feature.id))
    const allFeatureIds = new Set(RACE_TRAITS_2014.flatMap((race) => race.featureIds))
    expect([...allFeatureIds].filter((id) => !summaryIds.has(id))).toEqual([])
    expect(RACIAL_FEATURE_SUMMARIES_2014.map((feature) => feature.id).sort())
      .toEqual([...allFeatureIds].sort())
  })
})
