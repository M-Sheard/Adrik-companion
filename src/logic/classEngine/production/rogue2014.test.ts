import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../../../data/defaults.ts'
import { createDefaultAdrik } from '../../../data/adrikFixture.ts'
import { classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E, SKILLS } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import { hasSkillExpertise, skillBonus } from '../../calculations.ts'
import { characterSavingThrowProficient } from '../../classAutomation.ts'
import { canCompleteCreation } from '../../choiceCompletion.ts'
import { wrapCharacter } from '../../characterLibrary.ts'
import { applyIndependentSkillTick, INDEPENDENT_SKILL_SOURCE } from '../../skillProficiencySources.ts'
import { parseCharacter, toBackup, validateBackup } from '../../validate.ts'
import {
  applyEngineProgression,
  applyResourceRest,
  asSubject,
  engineReadiness,
  listClassResources,
  requiredPendingChoices,
  resolveChoices,
  resolveFeatures,
  ROGUE_2014,
  ROGUE_CLASS_SKILL_IDS,
  ROGUE_STROKE_OF_LUCK_ID,
  rogueExpertisePickAt,
  selectChoice,
  selectSubclass,
  sheetForFixture,
  sneakAttackDiceAt,
  spendClassResource,
  THIEF_2014,
} from '../index.ts'
import { engineDefinitionFor } from './index.ts'

const ROGUE_FOUR_SKILLS = ['stealth', 'perception', 'acrobatics', 'investigation'] as const

function withSkills(state: CharacterState, skillIds: string[]): CharacterState {
  return skillIds.reduce((next, id) => applyIndependentSkillTick(next, id, true), state)
}

function withClassSkills(state: CharacterState, skillIds: readonly string[] = ROGUE_FOUR_SKILLS): CharacterState {
  const primary = state.classes[0]
  const sheet = primary
    ? {
        ...state,
        classes: state.classes.map((row, index) =>
          index === 0
            ? { ...row, choices: { ...row.choices, 'rogue-class-skills': [...skillIds] } }
            : row,
        ),
      }
    : state
  return withSkills(sheet, [...skillIds])
}

function thief(level: number): CharacterState {
  const pick = rogueExpertisePickAt(level)
  const expertise =
    pick >= 4 ? ['stealth', 'perception', 'acrobatics', 'thieves-tools'] : ['stealth', 'perception']
  const sheet = sheetForFixture(ROGUE_2014, {
    level,
    subclassId: level >= 3 ? 'rogue-thief' : null,
    choices: { 'rogue-expertise': expertise, 'rogue-class-skills': [...ROGUE_FOUR_SKILLS] },
    abilities: { dex: 16, int: 12, wis: 10, con: 12 },
    name: 'Synthetic Thief',
  })
  return withSkills(sheet, [...ROGUE_FOUR_SKILLS])
}

function featuresOf(state: CharacterState) {
  const result = resolveFeatures(asSubject(state, ROGUE_2014), ROGUE_2014)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  return result.ok ? result.value : []
}

function resourcesOf(state: CharacterState) {
  const result = listClassResources(asSubject(state, ROGUE_2014), ROGUE_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function mustSelect(state: CharacterState, featureId: string, optionIds: string[]) {
  const result = selectChoice(asSubject(state, ROGUE_2014), ROGUE_2014, featureId, optionIds)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  return result.ok ? result.state : state
}

describe('production 2014 Rogue registry', () => {
  it('is engine-ready and registered only for 2014', () => {
    const ready = engineReadiness(ROGUE_2014)
    expect(ready.ok, ready.ok ? '' : ready.errors.join('; ')).toBe(true)
    expect(ROGUE_2014.origin).toBe('production')
    expect(ROGUE_2014.progression).toHaveLength(20)
    expect(engineDefinitionFor('rogue', RULESET_2014_5E)).toBe(ROGUE_2014)
    expect(engineDefinitionFor('rogue', RULESET_2024_5E)).toBeNull()
    expect(classDefinition('rogue', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('rogue', 'rogue-thief', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('rogue', 'rogue-assassin', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('rogue', 'rogue-arcane-trickster', RULESET_2014_5E)?.implemented).toBe(true)
    expect(THIEF_2014.implemented).toBe(true)
  })
})

describe('2014 Rogue progression 1–20', () => {
  it('unlocks features and Sneak Attack dice at the PHB levels', () => {
    const at = (level: number) => featuresOf(thief(level)).map((row) => row.id)
    expect(at(1)).toEqual(
      expect.arrayContaining([
        'rogue-proficiencies',
        'rogue-class-skills',
        'rogue-expertise',
        'rogue-sneak-attack',
        'rogue-thieves-cant',
      ]),
    )
    expect(at(1)).not.toContain('rogue-cunning-action')
    expect(at(2)).toContain('rogue-cunning-action')
    expect(at(3)).toEqual(
      expect.arrayContaining(['rogue-roguish-archetype', 'rogue-thief-fast-hands', 'rogue-thief-second-story-work']),
    )
    expect(at(4)).toContain('rogue-asi-4')
    expect(at(5)).toContain('rogue-uncanny-dodge')
    expect(at(6)).toContain('rogue-expertise-6')
    expect(at(7)).toContain('rogue-evasion')
    expect(at(8)).toContain('rogue-asi-8')
    expect(at(9)).toContain('rogue-thief-supreme-sneak')
    expect(at(10)).toContain('rogue-asi-10')
    expect(at(11)).toContain('rogue-reliable-talent')
    expect(at(12)).toContain('rogue-asi-12')
    expect(at(13)).toContain('rogue-thief-use-magic-device')
    expect(at(14)).toContain('rogue-blindsense')
    expect(at(15)).toContain('rogue-slippery-mind')
    expect(thief(14).savingThrowProficiency.wis).toBe(false)
    expect(characterSavingThrowProficient(thief(14), RULESET_2014_5E, 'wis')).toBe(false)
    expect(characterSavingThrowProficient(thief(15), RULESET_2014_5E, 'wis')).toBe(true)
    expect(characterSavingThrowProficient(thief(15), RULESET_2014_5E, 'int')).toBe(true)
    expect(characterSavingThrowProficient(thief(15), RULESET_2014_5E, 'cha')).toBe(false)
    expect(at(16)).toContain('rogue-asi-16')
    expect(at(17)).toContain('rogue-thief-thiefs-reflexes')
    expect(at(18)).toContain('rogue-elusive')
    expect(at(19)).toContain('rogue-asi-19')
    expect(at(20)).toContain('rogue-stroke-of-luck')

    const expectedDice = ['1d6', '1d6', '2d6', '2d6', '3d6', '3d6', '4d6', '4d6', '5d6', '5d6', '6d6', '6d6', '7d6', '7d6', '8d6', '8d6', '9d6', '9d6', '10d6', '10d6']
    for (let level = 1; level <= 20; level += 1) {
      expect(sneakAttackDiceAt(level), `sneak attack at ${level}`).toBe(expectedDice[level - 1])
      const sheet = thief(level)
      expect(sheet.hitDice.die).toBe(8)
      const luck = resourcesOf(sheet).find((row) => row.id === ROGUE_STROKE_OF_LUCK_ID)
      if (level < 20) expect(luck).toBeUndefined()
      else expect(luck?.max).toBe(1)
    }
  })

  it('levels 1–20 through the engine with Expertise and Thief', () => {
    let sheet = sheetForFixture(ROGUE_2014, {
      level: 1,
      subclassId: null,
      abilities: { dex: 16, con: 12 },
      name: 'Level-up Thief',
    })
    sheet = mustSelect(sheet, 'rogue-class-skills', ['stealth', 'perception', 'acrobatics', 'sleight-of-hand'])
    sheet = mustSelect(sheet, 'rogue-expertise', ['stealth', 'perception'])
    for (let to = 2; to <= 20; to += 1) {
      const applied = applyEngineProgression(asSubject(sheet, ROGUE_2014), ROGUE_2014, {
        hpGained: 5,
        asiNotes: '',
        notes: `to ${to}`,
        date: '2026-12-17',
      })
      expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
      if (!applied.ok) return
      sheet = applied.state
      expect(sheet.identity.level).toBe(to)
      expect(sheet.hitDice.die).toBe(8)
      if (to === 3) {
        const chosen = selectSubclass(asSubject(sheet, ROGUE_2014), ROGUE_2014, 'rogue-thief')
        expect(chosen.ok).toBe(true)
        if (!chosen.ok) return
        sheet = chosen.state
      }
      if (to === 6) {
        sheet = mustSelect(sheet, 'rogue-expertise', ['stealth', 'perception', 'acrobatics', 'thieves-tools'])
      }
    }
    expect(sheet.progression.history).toHaveLength(19)
    expect(featuresOf(sheet).some((row) => row.id === 'rogue-thief-thiefs-reflexes')).toBe(true)
    expect(resourcesOf(sheet).find((row) => row.id === ROGUE_STROKE_OF_LUCK_ID)?.max).toBe(1)
    expect(sneakAttackDiceAt(20)).toBe('10d6')
  })
})

describe('Expertise, subclass, and Stroke of Luck', () => {
  it('requires two Expertise picks at 1 and four at 6, only from proficient skills', () => {
    const blank = sheetForFixture(ROGUE_2014, { level: 1, subclassId: null })
    const pending = requiredPendingChoices(asSubject(blank, ROGUE_2014), ROGUE_2014)
    expect(pending.ok).toBe(true)
    if (pending.ok) {
      expect(pending.value.map((row) => row.featureId).sort()).toEqual(['rogue-class-skills', 'rogue-expertise'])
    }
    const withoutSkills = selectChoice(asSubject(blank, ROGUE_2014), ROGUE_2014, 'rogue-expertise', [
      'stealth',
      'perception',
    ])
    expect(withoutSkills.ok).toBe(false)
    const ready = withClassSkills(blank, ['stealth', 'perception', 'acrobatics', 'investigation'])
    const toolsOnly = mustSelect(ready, 'rogue-expertise', ['stealth', 'thieves-tools'])
    expect(toolsOnly.classes[0]?.choices['rogue-expertise']).toEqual(['stealth', 'thieves-tools'])
    const tooMany = selectChoice(asSubject(ready, ROGUE_2014), ROGUE_2014, 'rogue-expertise', [
      'stealth',
      'perception',
      'acrobatics',
    ])
    expect(tooMany.ok).toBe(false)
    const atSix = thief(6)
    const choices = resolveChoices(asSubject(atSix, ROGUE_2014), ROGUE_2014)
    expect(choices.ok).toBe(true)
    if (choices.ok) {
      expect(choices.value.find((row) => row.featureId === 'rogue-expertise')?.pick).toBe(4)
      expect(choices.value.find((row) => row.featureId === 'rogue-expertise')?.kind).toBe('completed')
    }
    expect(SKILLS.some((skill) => skill.id === 'stealth')).toBe(true)
  })

  it('doubles proficiency for Expertise skills and not for other skills', () => {
    const sheet = thief(1)
    expect(hasSkillExpertise(sheet, 'stealth')).toBe(true)
    expect(hasSkillExpertise(sheet, 'investigation')).toBe(false)
    expect(skillBonus(sheet, 'stealth')).toBe(3 + 4)
    expect(skillBonus(sheet, 'investigation')).toBe(1 + 2)
    expect(skillBonus(sheet, 'medicine')).toBe(0)
    sheet.skillProficiency.medicine = true
    expect(skillBonus(sheet, 'medicine')).toBe(2)
  })

  it('stores Assassin and Arcane Trickster without Thief features', () => {
    const assassin = withClassSkills(
      sheetForFixture(ROGUE_2014, {
        level: 9,
        subclassId: 'rogue-assassin',
        choices: { 'rogue-expertise': ['stealth', 'perception'] },
      }),
    )
    const ids = featuresOf(assassin).map((row) => row.id)
    expect(ids).toContain('rogue-sneak-attack')
    expect(ids).not.toContain('rogue-thief-fast-hands')
    expect(ids).not.toContain('rogue-thief-supreme-sneak')
    const trickster = withClassSkills(
      sheetForFixture(ROGUE_2014, {
        level: 3,
        subclassId: 'rogue-arcane-trickster',
        choices: { 'rogue-expertise': ['stealth', 'perception'] },
      }),
    )
    expect(featuresOf(trickster).some((row) => row.id === 'rogue-thief-fast-hands')).toBe(false)
  })

  it('spends Stroke of Luck and restores it on a short rest', () => {
    const sheet = thief(20)
    const spent = spendClassResource(asSubject(sheet, ROGUE_2014), ROGUE_2014, ROGUE_STROKE_OF_LUCK_ID)
    expect(spent.ok).toBe(true)
    if (!spent.ok) return
    expect(spent.state.classResourceUsage?.[ROGUE_STROKE_OF_LUCK_ID]?.used).toBe(1)
    const short = applyResourceRest(asSubject(spent.state, ROGUE_2014), ROGUE_2014, 'short')
    expect(short.ok).toBe(true)
    if (short.ok) {
      expect(short.state.classResourceUsage?.[ROGUE_STROKE_OF_LUCK_ID]?.used).toBe(0)
    }
  })

  it('round-trips a Thief through backup and keeps a Cleric backup compatible', () => {
    const original = thief(5)
    const backup = toBackup(original, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    expect(backup.version).toBe(DATA_VERSION)
    const parsed = validateBackup(backup)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.character.classes[0]?.classId).toBe('rogue')
    expect(parsed.character.classes[0]?.subclassId).toBe('rogue-thief')
    expect(parsed.character.classes[0]?.choices['rogue-expertise']).toEqual(['stealth', 'perception'])
    const errors: string[] = []
    const roundTrip = parseCharacter(JSON.parse(JSON.stringify(parsed.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(roundTrip?.identity.name).toBe('Synthetic Thief')

    const adrikBackup = toBackup(createDefaultAdrik(), '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    const adrikParsed = validateBackup(adrikBackup)
    expect(adrikParsed.ok).toBe(true)
    if (!adrikParsed.ok) return
    expect(adrikParsed.character.identity.name).toBe('Adrik Frostbeard')
    expect(adrikParsed.character.classes[0]?.classId).toBe('cleric')

    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
    })
    const rogueRecord = wrapCharacter(parsed.character, { ruleset: RULESET_2014_5E })
    const fighterRecord = wrapCharacter(fighter, { ruleset: RULESET_2014_5E })
    expect(rogueRecord.id).not.toBe(fighterRecord.id)
    expect(rogueRecord.state.classes[0]?.classId).toBe('rogue')
    expect(fighterRecord.state.classes[0]?.classId).toBe('fighter')
  })
})

describe('2014 Rogue class skills and Expertise prerequisites', () => {
  it('requires exactly four skills from the 2014 Rogue class list', () => {
    const blank = sheetForFixture(ROGUE_2014, { level: 1, subclassId: null })
    expect([...ROGUE_CLASS_SKILL_IDS]).toEqual([
      'acrobatics',
      'athletics',
      'deception',
      'insight',
      'intimidation',
      'investigation',
      'perception',
      'performance',
      'persuasion',
      'sleight-of-hand',
      'stealth',
    ])
    const three = selectChoice(asSubject(blank, ROGUE_2014), ROGUE_2014, 'rogue-class-skills', [
      'stealth',
      'acrobatics',
      'perception',
    ])
    expect(three.ok).toBe(true)
    if (!three.ok) return
    const pending = requiredPendingChoices(asSubject(three.state, ROGUE_2014), ROGUE_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'rogue-class-skills')).toBe(true)
    const four = mustSelect(blank, 'rogue-class-skills', [...ROGUE_FOUR_SKILLS])
    expect(four.skillProficiency.stealth).toBe(true)
    expect(four.skillProficiency.perception).toBe(true)
    expect(four.skillProficiency.acrobatics).toBe(true)
    expect(four.skillProficiency.investigation).toBe(true)
    expect(hasSkillExpertise(four, 'stealth')).toBe(false)
    const done = requiredPendingChoices(asSubject(four, ROGUE_2014), ROGUE_2014)
    expect(done.ok && done.value.some((row) => row.featureId === 'rogue-class-skills')).toBe(false)
  })

  it('rejects class-skill selections outside the permitted Rogue list', () => {
    const blank = sheetForFixture(ROGUE_2014, { level: 1, subclassId: null })
    const arcana = selectChoice(asSubject(blank, ROGUE_2014), ROGUE_2014, 'rogue-class-skills', [
      'stealth',
      'acrobatics',
      'perception',
      'arcana',
    ])
    expect(arcana.ok).toBe(false)
    const medicine = selectChoice(asSubject(blank, ROGUE_2014), ROGUE_2014, 'rogue-class-skills', [
      'stealth',
      'acrobatics',
      'perception',
      'medicine',
    ])
    expect(medicine.ok).toBe(false)
    const five = selectChoice(asSubject(blank, ROGUE_2014), ROGUE_2014, 'rogue-class-skills', [
      ...ROGUE_FOUR_SKILLS,
      'athletics',
    ])
    expect(five.ok).toBe(false)
  })

  it('allows two proficient skills, or one proficient skill and thieves’ tools, for level-1 Expertise', () => {
    const skilled = withClassSkills(sheetForFixture(ROGUE_2014, { level: 1, subclassId: null }))
    const twoSkills = mustSelect(skilled, 'rogue-expertise', ['stealth', 'perception'])
    expect(twoSkills.classes[0]?.choices['rogue-expertise']).toEqual(['stealth', 'perception'])
    const skillAndTools = mustSelect(skilled, 'rogue-expertise', ['investigation', 'thieves-tools'])
    expect(skillAndTools.classes[0]?.choices['rogue-expertise']).toEqual(['investigation', 'thieves-tools'])
  })

  it('rejects Expertise in skills the character is not proficient in', () => {
    const skilled = withClassSkills(sheetForFixture(ROGUE_2014, { level: 1, subclassId: null }))
    const notProficient = selectChoice(asSubject(skilled, ROGUE_2014), ROGUE_2014, 'rogue-expertise', [
      'stealth',
      'arcana',
    ])
    expect(notProficient.ok).toBe(false)
    const blank = sheetForFixture(ROGUE_2014, { level: 1, subclassId: null })
    const choices = resolveChoices(asSubject(blank, ROGUE_2014), ROGUE_2014)
    expect(choices.ok).toBe(true)
    if (!choices.ok) return
    const expertise = choices.value.find((row) => row.featureId === 'rogue-expertise')
    expect(expertise?.eligibleOptionIds).toEqual(['thieves-tools'])
    expect(expertise?.prerequisite.status).toBe('awaiting-choice')
    expect(expertise?.prerequisite.sourceFeatureIds).toContain('rogue-class-skills')
    expect(choices.value.findIndex((row) => row.featureId === 'rogue-class-skills')).toBeLessThan(
      choices.value.findIndex((row) => row.featureId === 'rogue-expertise'),
    )
  })

  it('requires two more valid Expertise picks at Rogue 6', () => {
    const atFive = thief(5)
    expect(atFive.classes[0]?.choices['rogue-expertise']).toEqual(['stealth', 'perception'])
    const applied = applyEngineProgression(asSubject(atFive, ROGUE_2014), ROGUE_2014, {
      hpGained: 5,
      asiNotes: '',
      notes: 'to 6',
      date: '2026-12-17',
    })
    expect(applied.ok).toBe(true)
    if (!applied.ok) return
    expect(applied.state.identity.level).toBe(6)
    const pending = requiredPendingChoices(asSubject(applied.state, ROGUE_2014), ROGUE_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'rogue-expertise')).toBe(true)
    const tooSoon = applyEngineProgression(asSubject(applied.state, ROGUE_2014), ROGUE_2014, {
      hpGained: 5,
      asiNotes: '',
      notes: 'to 7',
      date: '2026-12-17',
    })
    expect(tooSoon.ok).toBe(false)
    const invalid = selectChoice(asSubject(applied.state, ROGUE_2014), ROGUE_2014, 'rogue-expertise', [
      'stealth',
      'perception',
      'acrobatics',
      'arcana',
    ])
    expect(invalid.ok).toBe(false)
    const complete = mustSelect(applied.state, 'rogue-expertise', [
      'stealth',
      'perception',
      'acrobatics',
      'thieves-tools',
    ])
    const after = requiredPendingChoices(asSubject(complete, ROGUE_2014), ROGUE_2014)
    expect(after.ok && after.value.some((row) => row.featureId === 'rogue-expertise')).toBe(false)
  })

  it('preserves existing skill ticks and does not manufacture a class-skill choice from them', () => {
    const existing = withSkills(sheetForFixture(ROGUE_2014, { level: 1, subclassId: null, name: 'Old Nix' }), [
      'stealth',
      'sleight-of-hand',
      'arcana',
    ])
    expect(existing.classes[0]?.choices['rogue-class-skills']).toBeUndefined()
    expect(existing.skillProficiency.stealth).toBe(true)
    expect(existing.skillProficiency.arcana).toBe(true)
    const backup = toBackup(existing, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    expect(backup.version).toBe(DATA_VERSION)
    const parsed = validateBackup(backup)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.character.skillProficiency.stealth).toBe(true)
    expect(parsed.character.skillProficiency.arcana).toBe(true)
    expect(parsed.character.classes[0]?.choices['rogue-class-skills']).toBeUndefined()
    const pending = requiredPendingChoices(asSubject(parsed.character, ROGUE_2014), ROGUE_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'rogue-class-skills')).toBe(true)
    const errors: string[] = []
    const roundTrip = parseCharacter(JSON.parse(JSON.stringify(parsed.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(roundTrip?.skillProficiency.arcana).toBe(true)
  })

  it('removes only the class-skill grant and keeps an independent proficiency', () => {
    const independent = withSkills(sheetForFixture(ROGUE_2014, { level: 1, subclassId: null }), ['stealth'])
    const selected = mustSelect(independent, 'rogue-class-skills', [
      'stealth',
      'acrobatics',
      'perception',
      'investigation',
    ])
    expect(selected.skillProficiency.stealth).toBe(true)
    expect(selected.skillProficiency.acrobatics).toBe(true)
    expect(selected.skillProficiencySources?.stealth).toEqual(
      expect.arrayContaining([INDEPENDENT_SKILL_SOURCE, 'rogue-class-skills']),
    )
    const swapped = mustSelect(selected, 'rogue-class-skills', [
      'athletics',
      'acrobatics',
      'perception',
      'investigation',
    ])
    expect(swapped.skillProficiency.stealth).toBe(true)
    expect(swapped.skillProficiency.acrobatics).toBe(true)
    expect(swapped.skillProficiency.athletics).toBe(true)
    expect(swapped.skillProficiencySources?.stealth).toEqual([INDEPENDENT_SKILL_SOURCE])
    expect(swapped.skillProficiencySources?.acrobatics).toEqual(['rogue-class-skills'])
  })

  it('clears a class-skill grant that had no independent source', () => {
    const blank = sheetForFixture(ROGUE_2014, { level: 1, subclassId: null })
    const selected = mustSelect(blank, 'rogue-class-skills', [...ROGUE_FOUR_SKILLS])
    expect(selected.skillProficiency.stealth).toBe(true)
    const swapped = mustSelect(selected, 'rogue-class-skills', [
      'athletics',
      'acrobatics',
      'perception',
      'investigation',
    ])
    expect(swapped.skillProficiency.stealth).toBe(false)
    expect(swapped.skillProficiency.athletics).toBe(true)
  })

  it('keeps manually recorded ticks through load, Character-tab edits, and backup', () => {
    const blank = sheetForFixture(ROGUE_2014, { level: 1, subclassId: null, name: 'Nix' })
    const existing = {
      ...blank,
      skillProficiency: { ...blank.skillProficiency, stealth: true, arcana: true },
    }
    const errors: string[] = []
    const loaded = parseCharacter(JSON.parse(JSON.stringify(existing)) as unknown, errors)
    expect(errors).toEqual([])
    expect(loaded?.skillProficiency.stealth).toBe(true)
    expect(loaded?.skillProficiency.arcana).toBe(true)
    expect(loaded?.skillProficiencySources).toBeUndefined()
    const edited = applyIndependentSkillTick(loaded!, 'insight', true)
    expect(edited.skillProficiency.insight).toBe(true)
    expect(edited.skillProficiency.stealth).toBe(true)
    const clearedInsight = applyIndependentSkillTick(edited, 'insight', false)
    expect(clearedInsight.skillProficiency.insight).toBe(false)
    expect(clearedInsight.skillProficiency.stealth).toBe(true)
    const backup = toBackup(clearedInsight, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    const parsed = validateBackup(backup)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.character.skillProficiency.stealth).toBe(true)
    expect(parsed.character.skillProficiency.arcana).toBe(true)
    expect(parsed.character.skillProficiency.insight).toBe(false)
  })

  it('still treats class-skill grants as legitimate Expertise proficiencies', () => {
    const blank = sheetForFixture(ROGUE_2014, { level: 1, subclassId: null })
    const skilled = mustSelect(blank, 'rogue-class-skills', [...ROGUE_FOUR_SKILLS])
    const expertise = mustSelect(skilled, 'rogue-expertise', ['stealth', 'thieves-tools'])
    expect(expertise.classes[0]?.choices['rogue-expertise']).toEqual(['stealth', 'thieves-tools'])
    expect(hasSkillExpertise(expertise, 'stealth')).toBe(true)
    expect(canCompleteCreation(expertise, RULESET_2014_5E).ok).toBe(true)
  })
})
