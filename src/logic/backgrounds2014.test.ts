import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { backgroundCatalog2014, backgroundDefinition2014 } from '../data/backgroundCatalog2014.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { applyBackgroundSelection, LANGUAGE_OPTIONS_2014, materializeBackgroundStartingEquipment, resolveBackgroundStartingEquipment, validateBackgroundApplication } from './backgrounds2014.ts'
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
  it('exposes only the six catalogued SRD backgrounds with stable ids', () => {
    expect(backgroundCatalog2014().map((background) => background.id)).toEqual([
      'acolyte', 'criminal', 'folk-hero', 'noble', 'sage', 'soldier',
    ])
    expect(backgroundCatalog2014().every((background) =>
      background.ruleset === RULESET_2014_5E && background.source === 'SRD 5.1' && background.license === 'CC BY 4.0',
    )).toBe(true)
    expect(backgroundDefinition2014('SAGE')?.name).toBe('Sage')
    expect(backgroundDefinition2014('urchin')).toBeNull()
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
    expect(state.languages).toBeUndefined()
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
    const first = applyBackgroundSelection(state, RULESET_2014_5E, {
      backgroundId: 'sage',
      choices: { languages: ['dwarvish', 'elvish'] },
    })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const second = applyBackgroundSelection(first.state, RULESET_2014_5E, {
      backgroundId: 'acolyte',
      choices: { languages: ['dwarvish', 'celestial'] },
    })
    expect(second.ok).toBe(false)
    const corrected = applyBackgroundSelection(first.state, RULESET_2014_5E, {
      backgroundId: 'acolyte',
      choices: { languages: ['dwarvish', 'celestial'] },
      replacements: { languages: { dwarvish: 'infernal' } },
    })
    expect(corrected.ok).toBe(true)
    if (corrected.ok) {
      expect(sourcesForLanguage(corrected.state, 'dwarvish')).toEqual(['background:sage'])
      expect(sourcesForLanguage(corrected.state, 'infernal')).toEqual(['background:acolyte'])
    }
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

  it('resolves all six background equipment packages to real catalogue items', () => {
    const selections: Record<string, Record<string, string[]>> = {
      acolyte: { 'holy-symbol': ['holy-symbol-amulet'], 'prayer-text': ['prayer-book'] },
      criminal: { 'gaming-set': ['dice-set'] },
      'folk-hero': { 'artisan-tools': ['smiths-tools'] },
      noble: { 'gaming-set': ['playing-card-set'] },
      sage: {},
      soldier: { 'gaming-set': ['dice-set'] },
    }
    for (const background of backgroundCatalog2014()) {
      const result = resolveBackgroundStartingEquipment(background.id, selections[background.id] ?? {})
      expect(result.ok, background.id).toBe(true)
      if (result.ok) {
        expect(result.items.length, background.id).toBeGreaterThan(0)
        expect(result.items.every((item) => item.entry.ruleset === RULESET_2014_5E), background.id).toBe(true)
        expect(result.startingGold, background.id).toBe(background.startingGold)
      }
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

  it('exports the complete 2014 language option list for origin selectors', () => {
    expect(LANGUAGE_OPTIONS_2014).toContain('undercommon')
    expect(LANGUAGE_OPTIONS_2014).toContain('common')
  })
})
