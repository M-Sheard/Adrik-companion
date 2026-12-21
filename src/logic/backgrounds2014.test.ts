import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { BACKGROUND_CHOICE_OPTIONS, BACKGROUNDS_2014_SRD, backgroundCatalog2014, backgroundDefinition2014 } from '../data/backgroundCatalog2014.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { applyBackgroundSelection, applyCustomBackgroundSelection, CUSTOM_BACKGROUND_TOOL_OPTIONS_2014, LANGUAGE_OPTIONS_2014, materializeBackgroundStartingEquipment, revalidateAppliedBackground, resolveBackgroundStartingEquipment, validateBackgroundApplication } from './backgrounds2014.ts'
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

describe('2014 SRD backgrounds', () => {
  it('exposes all thirteen 2014 PHB backgrounds and preserves SRD attribution', () => {
    expect(backgroundCatalog2014().map((background) => background.id)).toEqual([
      'acolyte', 'charlatan', 'criminal', 'entertainer', 'folk-hero', 'guild-artisan',
      'hermit', 'noble', 'outlander', 'sage', 'sailor', 'soldier', 'urchin',
    ])
    expect(BACKGROUNDS_2014_SRD.map((background) => background.id)).toEqual([
      'acolyte', 'criminal', 'folk-hero', 'noble', 'sage', 'soldier',
    ])
    expect(BACKGROUNDS_2014_SRD.every((background) =>
      background.ruleset === RULESET_2014_5E && background.source === 'SRD 5.1' && background.license === 'CC BY 4.0',
    )).toBe(true)
    expect(backgroundCatalog2014().filter((background) => background.source === "Player's Handbook (2014)")).toHaveLength(7)
    expect(backgroundDefinition2014('charlatan')?.equipmentChoices[0]?.options.map((option) => option.itemName)).toEqual([
      'Stoppered bottles of coloured liquid', 'Weighted dice', 'Marked cards', 'Imitation signet ring',
    ])
    expect(backgroundDefinition2014('charlatan')?.equipment.map((item) => item.itemName)).not.toContain('False identity papers')
    expect(backgroundDefinition2014('sailor')?.equipment.map((item) => item.itemName)).toContain('Lucky charm')
    expect(backgroundDefinition2014('SAGE')?.name).toBe('Sage')
    expect(backgroundDefinition2014('urchin')?.name).toBe('Urchin')
  })


  it('applies and revalidates a custom background with two skills and two mixed tool or language proficiencies', () => {
    const result = applyCustomBackgroundSelection(character(), RULESET_2014_5E, {
      skills: ['arcana', 'survival'],
      toolAndLanguageProficiencies: ['tool:herbalism-kit', 'language:abyssal'],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.grantedSkills).toEqual(['arcana', 'survival'])
    expect(result.grantedTools).toEqual(['herbalism-kit'])
    expect(result.grantedLanguages).toEqual(['abyssal'])
    expect(sourcesForSkill(result.state, 'arcana')).toEqual(['background:custom'])
    expect(sourcesForTool(result.state, 'herbalism-kit')).toEqual(['background:custom'])
    expect(sourcesForLanguage(result.state, 'abyssal')).toEqual(['background:custom'])
    expect(result.state.originSelections?.backgroundId).toBe('custom')
    const revalidated = revalidateAppliedBackground(result.state, RULESET_2014_5E)
    expect(revalidated.ok).toBe(true)
    if (revalidated.ok) {
      expect(sourcesForSkill(revalidated.state, 'survival')).toEqual(['background:custom'])
      expect(sourcesForLanguage(revalidated.state, 'abyssal')).toEqual(['background:custom'])
    }
  })

  it('limits custom background tool choices to proficiencies from sample backgrounds', () => {
    expect(CUSTOM_BACKGROUND_TOOL_OPTIONS_2014).not.toContain('poisoners-kit')
    const result = applyCustomBackgroundSelection(character(), RULESET_2014_5E, {
      skills: ['arcana', 'survival'],
      toolAndLanguageProficiencies: ['tool:poisoners-kit', 'language:abyssal'],
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.join(' ')).toContain('not an available background tool proficiency')
  })

  it('rejects duplicate custom background proficiencies', () => {
    const base = character()
    base.skillProficiency.arcana = true
    base.languages = ['common']
    const result = applyCustomBackgroundSelection(base, RULESET_2014_5E, {
      skills: ['arcana', 'survival'],
      toolAndLanguageProficiencies: ['tool:herbalism-kit', 'language:common'],
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.join(' ')).toContain('arcana is already proficient')
      expect(result.errors.join(' ')).toContain('common is already known')
    }
  })

  it('includes all three 2014 gaming sets in background choices and Soldier equipment', () => {
    expect(BACKGROUND_CHOICE_OPTIONS['gaming-sets']).toEqual(['dice-set', 'dragonchess-set', 'playing-card-set'])
    expect(backgroundDefinition2014('soldier')?.equipmentChoices[0]?.options.map((option) => option.id)).toEqual([
      'dice-set', 'dragonchess-set', 'playing-card-set',
    ])
    const soldier = resolveBackgroundStartingEquipment('soldier', { 'gaming-set': ['dragonchess-set'] })
    expect(soldier.ok).toBe(true)
    if (soldier.ok) expect(soldier.items.some((item) => item.entry.name === 'Dragonchess set')).toBe(true)
  })

  it('limits Entertainer proficiency and equipment to a musical instrument', () => {
    const entertainer = backgroundDefinition2014('entertainer')
    expect(entertainer?.choices).toEqual([
      expect.objectContaining({ id: 'musical-instrument', kind: 'tool', count: 1, pool: 'musical-instruments' }),
    ])
    expect(entertainer?.equipmentChoices[0]?.options.map((option) => option.itemName)).not.toContain('Disguise kit')
    expect(BACKGROUND_CHOICE_OPTIONS['musical-instruments']).toContain('lute')
  })

  it('offers the 2014 Outlander additional language and musical-instrument choices', () => {
    const outlander = backgroundDefinition2014('outlander')
    expect(outlander).not.toBeNull()
    expect(outlander?.choices).toEqual([
      expect.objectContaining({ id: 'musical-instrument', kind: 'tool', count: 1, pool: 'musical-instruments' }),
      expect.objectContaining({ id: 'language', kind: 'language', count: 1, pool: 'languages' }),
    ])
    const result = applyBackgroundSelection(character(), RULESET_2014_5E, {
      backgroundId: 'outlander',
      choices: { 'musical-instrument': ['flute'], language: ['elvish'] },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(sourcesForTool(result.state, 'flute')).toEqual(['background:outlander'])
      expect(sourcesForLanguage(result.state, 'elvish')).toEqual(['background:outlander'])
    }
  })

  it('includes the starting pouch or purse in every 2014 background package', () => {
    for (const background of backgroundCatalog2014()) {
      expect(background.equipment.filter((item) => item.itemName === 'Pouch')).toHaveLength(1)
      const selections: Record<string, string[]> = {}
      for (const choice of background.choices) {
        selections[choice.id] = choice.pool === 'languages'
          ? Array.from({ length: choice.count }, (_, index) => ['celestial', 'elvish', 'draconic'][index]!)
          : Array.from({ length: choice.count }, (_, index) => BACKGROUND_CHOICE_OPTIONS[choice.pool][index]!)
      }
      for (const choice of background.equipmentChoices) {
        if (!selections[choice.id]) selections[choice.id] = [choice.options[0]!.id]
      }
      const resolved = resolveBackgroundStartingEquipment(background.id, selections)
      expect(resolved.ok, background.id).toBe(true)
      if (resolved.ok) {
        expect(resolved.items.filter((item) => item.entry.name === 'Pouch'), background.id).toHaveLength(1)
        expect(resolved.startingGold, background.id).toBe(background.startingGold)
      }
    }
  })

  it('resolves starting equipment for every 2014 PHB background', () => {
    for (const background of backgroundCatalog2014()) {
      const selections: Record<string, string[]> = {}
      for (const choice of background.choices) {
        selections[choice.id] = choice.pool === 'languages'
          ? Array.from({ length: choice.count }, (_, index) => ['celestial', 'elvish', 'draconic'][index]!)
          : Array.from({ length: choice.count }, (_, index) => BACKGROUND_CHOICE_OPTIONS[choice.pool][index]!)
      }
      for (const choice of background.equipmentChoices) {
        if (!selections[choice.id]) selections[choice.id] = [choice.options[0]!.id]
      }
      const result = resolveBackgroundStartingEquipment(background.id, selections)
      expect(result.ok, background.name + ': ' + (result.ok ? '' : result.errors.join('; '))).toBe(true)
      if (result.ok) {
        expect(result.items.length, background.id).toBeGreaterThan(0)
        expect(result.items.every((item) => item.entry.ruleset === RULESET_2014_5E), background.id).toBe(true)
        expect(result.startingGold, background.id).toBe(background.startingGold)
      }
    }
  })

  it('requires exact language choices before applying Acolyte', () => {
    const state = character()
    expect(validateBackgroundApplication(state, { backgroundId: 'acolyte' })).toContain(
      'Acolyte: Choose two languages requires exactly 2 selection(s).',
    )
    const result = applyBackgroundSelection(state, RULESET_2014_5E, {
      backgroundId: 'acolyte',
      choices: { languages: ['celestial', 'elvish'] },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.grantedSkills).toEqual(['insight', 'religion'])
      expect(result.grantedLanguages).toEqual(['celestial', 'elvish'])
      expect(sourcesForSkill(result.state, 'insight')).toEqual(['background:acolyte'])
      expect(sourcesForLanguage(result.state, 'elvish')).toEqual(['background:acolyte'])
    }
  })

  it('rejects duplicate or invalid language choices without changing the character', () => {
    const state = character()
    const result = applyBackgroundSelection(state, RULESET_2014_5E, {
      backgroundId: 'sage',
      choices: { languages: ['draconic', 'draconic'] },
    })
    expect(result.ok).toBe(false)
    expect(state.languages).toEqual([])
  })

  it('requires a replacement when a background skill duplicates an existing proficiency', () => {
    const state = character()
    state.skillProficiency.arcana = true
    expect(validateBackgroundApplication(state, { backgroundId: 'sage', choices: { languages: ['dwarvish', 'elvish'] } }))
      .toContain('Sage: arcana is already proficient; choose a different skill.')
    const result = applyBackgroundSelection(state, RULESET_2014_5E, {
      backgroundId: 'sage',
      choices: { languages: ['dwarvish', 'elvish'] },
      replacements: { skills: { arcana: 'nature' } },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.skillProficiency.arcana).toBe(true)
      expect(result.state.skillProficiency.nature).toBe(true)
      expect(sourcesForSkill(result.state, 'nature')).toEqual(['background:sage'])
    }
  })

  it('requires a different language when a background choice duplicates an existing language', () => {
    const state = character()
    state.languages = ['dwarvish']
    state.languageProficiencySources = { dwarvish: ['race:hill-dwarf'] }
    const second = applyBackgroundSelection(state, RULESET_2014_5E, {
      backgroundId: 'acolyte',
      choices: { languages: ['dwarvish', 'celestial'] },
    })
    expect(second.ok).toBe(false)
    const corrected = applyBackgroundSelection(state, RULESET_2014_5E, {
      backgroundId: 'acolyte',
      choices: { languages: ['dwarvish', 'celestial'] },
      replacements: { languages: { dwarvish: 'infernal' } },
    })
    expect(corrected.ok).toBe(true)
    if (corrected.ok) {
      expect(sourcesForLanguage(corrected.state, 'dwarvish')).toEqual(['race:hill-dwarf'])
      expect(sourcesForLanguage(corrected.state, 'infernal')).toEqual(['background:acolyte'])
    }
  })

  it('revalidates background grants when later class choices add a duplicate skill', () => {
    const first = applyBackgroundSelection(character(), RULESET_2014_5E, {
      backgroundId: 'sage',
      choices: { languages: ['dwarvish', 'elvish'] },
      replacements: { skills: { arcana: 'nature' } },
    })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const laterClassChoice = {
      ...first.state,
      skillProficiency: { ...first.state.skillProficiency, arcana: true },
      skillProficiencySources: { ...(first.state.skillProficiencySources ?? {}), arcana: ['class:fighter-skills'] },
    }
    const checked = revalidateAppliedBackground(laterClassChoice, RULESET_2014_5E)
    expect(checked.ok).toBe(true)
    if (checked.ok) {
      expect(checked.state.skillProficiency.arcana).toBe(true)
      expect(checked.state.skillProficiency.nature).toBe(true)
      expect(sourcesForSkill(checked.state, 'nature')).toEqual(['background:sage'])
    }
  })

  it('blocks finalisation if a later class choice duplicates a background skill without an alternative', () => {
    const first = applyBackgroundSelection(character(), RULESET_2014_5E, {
      backgroundId: 'sage',
      choices: { languages: ['dwarvish', 'elvish'] },
    })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const laterClassChoice = {
      ...first.state,
      skillProficiency: { ...first.state.skillProficiency, arcana: true },
      skillProficiencySources: { ...(first.state.skillProficiencySources ?? {}), arcana: ['class:fighter-skills'] },
    }
    const checked = revalidateAppliedBackground(laterClassChoice, RULESET_2014_5E)
    expect(checked.ok).toBe(false)
  })

  it('replaces the previous background and persists the new choice selection', () => {
    const first = applyBackgroundSelection(character(), RULESET_2014_5E, {
      backgroundId: 'sage',
      choices: { languages: ['dwarvish', 'elvish'] },
    })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const second = applyBackgroundSelection(first.state, RULESET_2014_5E, {
      backgroundId: 'acolyte',
      choices: { languages: ['celestial', 'infernal'] },
    })
    expect(second.ok).toBe(true)
    if (second.ok) {
      expect(second.state.skillProficiency.arcana).toBe(false)
      expect(second.state.skillProficiency.history).toBe(false)
      expect(second.state.skillProficiency.insight).toBe(true)
      expect(second.state.languages).not.toContain('dwarvish')
      expect(second.state.languages).not.toContain('elvish')
      expect(second.state.originSelections?.backgroundId).toBe('acolyte')
      expect(second.state.originChoiceSelections?.background?.languages).toEqual(['celestial', 'infernal'])
    }
  })

  it('does not apply a 2014 background to a 2024 character', () => {
    expect(applyBackgroundSelection(character(), RULESET_2024_5E, {
      backgroundId: 'soldier',
      choices: { 'gaming-set': ['dice-set'] },
    }).ok).toBe(false)
  })

  it('applies proficiency choices and fixed tools for the expanded PHB backgrounds', () => {
    const entertainer = applyBackgroundSelection(character(), RULESET_2014_5E, {
      backgroundId: 'entertainer',
      choices: { 'musical-instrument': ['lute'] },
    })
    expect(entertainer.ok).toBe(true)
    if (entertainer.ok) expect(sourcesForTool(entertainer.state, 'lute')).toEqual(['background:entertainer'])

    const guildArtisan = applyBackgroundSelection(character(), RULESET_2014_5E, {
      backgroundId: 'guild-artisan',
      choices: { 'artisan-tools': ['smiths-tools'], language: ['celestial'] },
    })
    expect(guildArtisan.ok).toBe(true)
    if (guildArtisan.ok) {
      expect(sourcesForTool(guildArtisan.state, 'smiths-tools')).toEqual(['background:guild-artisan'])
      expect(sourcesForLanguage(guildArtisan.state, 'celestial')).toEqual(['background:guild-artisan'])
    }

    const sailor = applyBackgroundSelection(character(), RULESET_2014_5E, { backgroundId: 'sailor' })
    expect(sailor.ok).toBe(true)
    if (sailor.ok) {
      expect(sourcesForTool(sailor.state, 'navigator-tools')).toEqual(['background:sailor'])
      expect(sourcesForTool(sailor.state, 'water-vehicles')).toEqual(['background:sailor'])
    }

    const urchin = applyBackgroundSelection(character(), RULESET_2014_5E, { backgroundId: 'urchin' })
    expect(urchin.ok).toBe(true)
    if (urchin.ok) {
      expect(sourcesForTool(urchin.state, 'disguise-kit')).toEqual(['background:urchin'])
      expect(sourcesForTool(urchin.state, 'thieves-tools')).toEqual(['background:urchin'])
    }
  })

  it('validates the Soldier gaming-set choice and applies fixed tool grants', () => {
    const result = applyBackgroundSelection(character(), RULESET_2014_5E, {
      backgroundId: 'soldier',
      choices: { 'gaming-set': ['dice-set'] },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.grantedTools).toEqual(['land-vehicles', 'dice-set'])
      expect(sourcesForTool(result.state, 'land-vehicles')).toEqual(['background:soldier'])
    }
  })


  it('materializes background catalogue items as character inventory with starting currency', () => {
    const result = materializeBackgroundStartingEquipment('soldier', { 'gaming-set': ['dice-set'] }, 'new-soldier')
    expect('errors' in result).toBe(false)
    if (!('errors' in result)) {
      expect(result.startingGold).toBe(10)
      expect(result.equipment.every((item) => item.inventoryOrigin === 'catalog' && item.catalogId)).toBe(true)
      expect(result.equipment[0]?.id).toBe('new-soldier-1')
      expect(result.equipment.some((item) => item.name === 'Military trophy')).toBe(true)
    }
  })

  it('does not guess missing equipment choices', () => {
    const result = resolveBackgroundStartingEquipment('acolyte', {})
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors).toContain('Acolyte: Choose a holy symbol requires exactly one selection.')
      expect(result.errors).toContain('Acolyte: Choose a prayer book or prayer wheel requires exactly one selection.')
    }
  })

  it('resolves the Sage quill and records the Hermit scroll-case contents', () => {
    const sage = resolveBackgroundStartingEquipment('sage', {})
    expect(sage.ok).toBe(true)
    if (sage.ok) expect(sage.items.some((item) => item.entry.name === 'Quill')).toBe(true)

    const hermit = resolveBackgroundStartingEquipment('hermit', {})
    expect(hermit.ok).toBe(true)
    if (hermit.ok) {
      expect(hermit.items.some((item) => item.entry.name === 'Case, map or scroll')).toBe(true)
      expect(hermit.notes).toContain('The scroll case is filled with notes from your studies or prayers.')
    }
  })

  it('exports the complete 2014 language option list for origin selectors', () => {
    expect(LANGUAGE_OPTIONS_2014).toContain('undercommon')
    expect(LANGUAGE_OPTIONS_2014).toContain('common')
  })

  it('resolves multiple Soldier skill overlaps introduced by later Fighter choices', () => {
    const soldier = applyBackgroundSelection(character(), RULESET_2014_5E, {
      backgroundId: 'soldier',
      choices: { 'gaming-set': ['dice-set'] },
    })
    expect(soldier.ok).toBe(true)
    if (!soldier.ok) return

    // Model Fighter skill choices being applied after the background.
    const laterFighterChoices = {
      ...soldier.state,
      skillProficiency: {
        ...soldier.state.skillProficiency,
        athletics: true,
        intimidation: true,
      },
      skillProficiencySources: {
        ...(soldier.state.skillProficiencySources ?? {}),
        athletics: ['class:fighter-skills'],
        intimidation: ['class:fighter-skills'],
      },
    }

    const unresolved = revalidateAppliedBackground(laterFighterChoices, RULESET_2014_5E)
    expect(unresolved.ok).toBe(false)
    if (!unresolved.ok) {
      expect(unresolved.errors.join(' ')).toContain('athletics is already proficient')
      expect(unresolved.errors.join(' ')).toContain('intimidation is already proficient')
    }

    const resolvedBackground = applyBackgroundSelection(laterFighterChoices, RULESET_2014_5E, {
      backgroundId: 'soldier',
      choices: { 'gaming-set': ['dice-set'] },
      replacements: { skills: { athletics: 'perception', intimidation: 'survival' } },
    })
    expect(resolvedBackground.ok).toBe(true)
    if (resolvedBackground.ok) {
      expect(sourcesForSkill(resolvedBackground.state, 'athletics')).toEqual(['class:fighter-skills'])
      expect(sourcesForSkill(resolvedBackground.state, 'intimidation')).toEqual(['class:fighter-skills'])
      expect(sourcesForSkill(resolvedBackground.state, 'perception')).toEqual(['background:soldier'])
      expect(sourcesForSkill(resolvedBackground.state, 'survival')).toEqual(['background:soldier'])
    }
  })


  it('rejects reusing one replacement for multiple background grants or replacing with another grant', () => {
    const state = character()
    state.skillProficiency.athletics = true
    state.skillProficiency.intimidation = true

    const reused = validateBackgroundApplication(state, {
      backgroundId: 'soldier',
      choices: { 'gaming-set': ['dice-set'] },
      replacements: { skills: { athletics: 'perception', intimidation: 'perception' } },
    })
    expect(reused.join(' ')).toContain('replacement skill can only be used once')

    const oneOverlap = character()
    oneOverlap.skillProficiency.athletics = true
    const colliding = validateBackgroundApplication(oneOverlap, {
      backgroundId: 'soldier',
      choices: { 'gaming-set': ['dice-set'] },
      replacements: { skills: { athletics: 'intimidation' } },
    })
    expect(colliding.join(' ')).toContain('already granted by this background')
  })

})
