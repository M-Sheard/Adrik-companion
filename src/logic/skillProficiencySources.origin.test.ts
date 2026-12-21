import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import {
  applyOriginProficiencyGrants,
  hasProficiencyOutsideSource,
  applyIndependentLanguageTick,
  applyIndependentToolTick,
  originBenefitSourceId,
  removeOriginProficiencyGrants,
  replaceOriginProficiencyGrants,
  sourcesForLanguage,
  sourcesForSkill,
  sourcesForTool,
} from './skillProficiencySources.ts'

function character() {
  return createBlankCharacter({
    name: 'Test',
    race: 'Human',
    className: 'Fighter',
    subclass: '',
    level: 1,
  })
}

describe('shared race/background proficiency grants', () => {
  it('detects existing proficiencies across origins while allowing the current origin to be replaced', () => {
    const base = character()
    const background = applyOriginProficiencyGrants(base, 'background:soldier', {
      skills: ['athletics'],
      tools: ['land-vehicles'],
      languages: ['dwarvish'],
    })
    expect(hasProficiencyOutsideSource(background, 'skill', 'athletics', 'background:')).toBe(false)
    expect(hasProficiencyOutsideSource(background, 'tool', 'land-vehicles', 'background:')).toBe(false)
    expect(hasProficiencyOutsideSource(background, 'language', 'dwarvish', 'background:')).toBe(false)
    expect(hasProficiencyOutsideSource(background, 'skill', 'athletics', 'race:')).toBe(true)

    const both = applyOriginProficiencyGrants(background, 'class:fighter', {
      skills: ['athletics'],
      tools: ['land-vehicles'],
      languages: ['dwarvish'],
    })
    expect(hasProficiencyOutsideSource(both, 'skill', 'athletics', 'background:')).toBe(true)
    expect(hasProficiencyOutsideSource(both, 'tool', 'land-vehicles', 'background:')).toBe(true)
    expect(hasProficiencyOutsideSource(both, 'language', 'dwarvish', 'background:')).toBe(true)
  })

  it('uses stable, namespaced source ids', () => {
    expect(originBenefitSourceId('background', 'soldier')).toBe('background:soldier')
    expect(originBenefitSourceId('race', 'high-elf')).toBe('race:high-elf')
  })

  it('adds and removes independent language and tool grants without erasing other sources', () => {
    const base = character()
    const withManual = applyIndependentLanguageTick(
      applyIndependentToolTick(base, 'poisoners-kit', true),
      'abyssal',
      true,
    )
    expect(sourcesForTool(withManual, 'poisoners-kit')).toEqual(['independent'])
    expect(sourcesForLanguage(withManual, 'abyssal')).toEqual(['independent'])
    const withBackground = applyOriginProficiencyGrants(withManual, 'background:custom', {
      tools: ['poisoners-kit'],
      languages: ['abyssal'],
    })
    const removedManual = applyIndependentLanguageTick(
      applyIndependentToolTick(withBackground, 'poisoners-kit', false),
      'abyssal',
      false,
    )
    expect(sourcesForTool(removedManual, 'poisoners-kit')).toEqual(['background:custom'])
    expect(sourcesForLanguage(removedManual, 'abyssal')).toEqual(['background:custom'])
    const removedBackground = removeOriginProficiencyGrants(removedManual, 'background:custom')
    expect(sourcesForTool(removedBackground, 'poisoners-kit')).toEqual([])
    expect(sourcesForLanguage(removedBackground, 'abyssal')).toEqual([])
  })

  it('keeps overlapping skill, tool and language grants until every source is removed', () => {
    const background = originBenefitSourceId('background', 'sage')
    const race = originBenefitSourceId('race', 'custom-lineage')
    const first = applyOriginProficiencyGrants(character(), background, {
      skills: ['arcana'],
      tools: ['alchemist-supplies'],
      languages: ['draconic'],
    })
    const both = applyOriginProficiencyGrants(first, race, {
      skills: ['arcana'],
      tools: ['alchemist-supplies'],
      languages: ['draconic'],
    })

    expect(sourcesForSkill(both, 'arcana')).toEqual([background, race])
    expect(sourcesForTool(both, 'alchemist-supplies')).toEqual([background, race])
    expect(sourcesForLanguage(both, 'draconic')).toEqual([background, race])
    expect(both.skillProficiency.arcana).toBe(true)
    expect(both.languages).toContain('draconic')

    const withoutBackground = removeOriginProficiencyGrants(both, background)
    expect(sourcesForSkill(withoutBackground, 'arcana')).toEqual([race])
    expect(sourcesForTool(withoutBackground, 'alchemist-supplies')).toEqual([race])
    expect(sourcesForLanguage(withoutBackground, 'draconic')).toEqual([race])
    expect(withoutBackground.skillProficiency.arcana).toBe(true)
    expect(withoutBackground.languages).toContain('draconic')

    const withoutRace = removeOriginProficiencyGrants(withoutBackground, race)
    expect(withoutRace.skillProficiency.arcana).toBe(false)
    expect(withoutRace.languages).not.toContain('draconic')
    expect(sourcesForTool(withoutRace, 'alchemist-supplies')).toEqual([])
  })

  it('preserves a manually recorded skill and language when an origin is removed', () => {
    const source = originBenefitSourceId('background', 'custom')
    const original = {
      ...character(),
      skillProficiency: { ...character().skillProficiency, history: true },
      languages: ['elvish'],
    }
    const granted = applyOriginProficiencyGrants(original, source, {
      skills: ['history'],
      languages: ['elvish'],
    })
    const restored = removeOriginProficiencyGrants(granted, source)

    expect(restored.skillProficiency.history).toBe(true)
    expect(sourcesForSkill(restored, 'history')).toEqual(['independent'])
    expect(restored.languages).toContain('elvish')
    expect(sourcesForLanguage(restored, 'elvish')).toEqual(['independent'])
  })

  it('does not duplicate grants when the same origin is applied twice', () => {
    const source = originBenefitSourceId('race', 'elf')
    const once = applyOriginProficiencyGrants(character(), source, { skills: ['perception'] })
    const twice = applyOriginProficiencyGrants(once, source, { skills: ['perception', 'perception'] })
    expect(sourcesForSkill(twice, 'perception')).toEqual([source])
  })

  it('replaces stale grants when the same origin selection changes', () => {
    const source = originBenefitSourceId('background', 'custom')
    const original = applyOriginProficiencyGrants(character(), source, {
      skills: ['arcana'],
      languages: ['draconic'],
    })
    const changed = replaceOriginProficiencyGrants(original, source, {
      skills: ['history'],
      languages: ['elvish'],
    })

    expect(changed.skillProficiency.arcana).toBe(false)
    expect(changed.skillProficiency.history).toBe(true)
    expect(changed.languages).not.toContain('draconic')
    expect(changed.languages).toContain('elvish')
    expect(sourcesForSkill(changed, 'history')).toEqual([source])
  })
})
