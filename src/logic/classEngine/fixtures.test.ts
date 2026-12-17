import { describe, expect, it } from 'vitest'
import { classCatalog, classDefinition } from '../../data/classCatalog.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../../types.ts'
import type { CharacterState } from '../../types.ts'
import {
  applyEngineProgression,
  asSubject,
  engineReadiness,
  inspectFeatureMechanics,
  listClassResources,
  previewEngineProgression,
  resolveChoices,
  resolveFeatures,
  selectChoice,
  selectSubclass,
  spendClassResource,
  spellcastingSnapshot,
} from './index.ts'
import type { ClassEngineDefinition } from './types.ts'
import {
  ALL_ARCHITECTURE_FIXTURES,
  FIXTURE_BARBARIAN,
  FIXTURE_CLERIC,
  FIXTURE_FIGHTER,
  FIXTURE_ROGUE,
  FIXTURE_WARLOCK,
  FIXTURE_WIZARD,
  sheetForFixture,
} from './fixtures.ts'

function subj(state: CharacterState, definition: ClassEngineDefinition) {
  return asSubject(state, definition)
}

function featuresOf(state: CharacterState, definition: ClassEngineDefinition) {
  const result = resolveFeatures(subj(state, definition), definition)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function choicesOf(state: CharacterState, definition: ClassEngineDefinition) {
  const result = resolveChoices(subj(state, definition), definition)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function resourcesOf(state: CharacterState, definition: ClassEngineDefinition) {
  const result = listClassResources(subj(state, definition), definition)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function mustSelectChoice(
  state: CharacterState,
  definition: ClassEngineDefinition,
  featureId: string,
  optionIds: string[],
) {
  const result = selectChoice(subj(state, definition), definition, featureId, optionIds)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

function mustSelectSubclass(
  state: CharacterState,
  definition: ClassEngineDefinition,
  subclassId: string | null,
) {
  const result = selectSubclass(subj(state, definition), definition, subclassId)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

describe('architecture fixtures are not production content', () => {
  it('keeps every fixture origin distinct from the live catalog', () => {
    expect(ALL_ARCHITECTURE_FIXTURES).toHaveLength(19)
    for (const fixture of ALL_ARCHITECTURE_FIXTURES) {
      expect(fixture.origin).toBe('architecture-fixture')
      expect(fixture.progression).toHaveLength(20)
      expect(classCatalog(fixture.ruleset).some((row) => row.notes === fixture.notes)).toBe(false)
    }
    expect(classDefinition('barbarian', RULESET_2014_5E)?.implemented).toBe(true)
    expect(classDefinition('paladin', RULESET_2014_5E)?.implemented).toBe(true)
    expect(classDefinition('druid', RULESET_2014_5E)?.implemented).toBe(true)
    expect(classDefinition('monk', RULESET_2014_5E)?.implemented).toBe(true)
    expect(classDefinition('rogue', RULESET_2014_5E)?.implemented).toBe(true)
    expect(classDefinition('wizard', RULESET_2014_5E)?.implemented).toBe(false)
    expect(classDefinition('warlock', RULESET_2014_5E)?.implemented).toBe(false)
    expect(classDefinition('fighter', RULESET_2014_5E)?.implemented).toBe(true)
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
    for (const fixture of ALL_ARCHITECTURE_FIXTURES) {
      const ready = engineReadiness(fixture)
      expect(ready.ok, `${fixture.name} ${fixture.ruleset}: ${ready.ok ? '' : ready.errors.join('; ')}`).toBe(true)
    }
  })
})

describe('Cleric fixture', () => {
  it('represents prepared-table progression, subclass at 3, and a class resource', () => {
    const sheet = sheetForFixture(FIXTURE_CLERIC, {
      level: 3,
      subclassId: 'fx-cleric-life',
      choices: { 'fx-cleric-divine-order': ['thaumaturge'] },
      abilities: { wis: 18 },
    })
    const snap = spellcastingSnapshot(FIXTURE_CLERIC, 1)
    expect(snap?.preparation.kind).toBe('table')
    expect(snap?.collection.kind).toBe('class-list')
    expect(snap?.preparedSpells).toBe(4)
    expect(snap?.slotProgression).toBe('full')
    expect(snap?.spellSlots).toEqual([2])
    expect(featuresOf(sheet, FIXTURE_CLERIC).some((f) => f.id === 'fx-life-disciple')).toBe(true)
    expect(resourcesOf(sheet, FIXTURE_CLERIC).some((row) => row.id === 'fixture-channel')).toBe(true)
  })
})

describe('Barbarian fixture', () => {
  it('represents Rage as a table resource plus a mechanic reference', () => {
    const sheet = sheetForFixture(FIXTURE_BARBARIAN, { level: 1 })
    const rage = resourcesOf(sheet, FIXTURE_BARBARIAN).find((row) => row.id === 'rage')
    expect(rage?.max).toBe(2)
    expect(rage?.recharge).toEqual({ short: 'none', long: 'all' })
    const mechanics = inspectFeatureMechanics(subj(sheet, FIXTURE_BARBARIAN), FIXTURE_BARBARIAN)
    expect(mechanics.ok).toBe(true)
    if (!mechanics.ok) return
    expect(mechanics.value.some((row) => row.mechanicId === 'rage-while-active' && row.ok)).toBe(true)
    expect(mechanics.value.some((row) => row.mechanicId === 'unarmoured-defence' && row.ok)).toBe(true)
    const atTwelve = sheetForFixture(FIXTURE_BARBARIAN, { level: 12, subclassId: 'fx-barb-berserker' })
    expect(resourcesOf(atTwelve, FIXTURE_BARBARIAN).find((row) => row.id === 'rage')?.max).toBe(5)
    expect(spellcastingSnapshot(FIXTURE_BARBARIAN, 12)).toBeNull()
  })
})

describe('Rogue fixture', () => {
  it('represents Sneak Attack as a mechanic and Expertise as a multi-pick choice', () => {
    const sheet = sheetForFixture(FIXTURE_ROGUE, { level: 1 })
    const sneak = featuresOf(sheet, FIXTURE_ROGUE).find((f) => f.id === 'fx-rogue-sneak')
    expect(sneak?.mechanics[0]?.mechanicId).toBe('sneak-attack-dice')
    expect(resourcesOf(sheet, FIXTURE_ROGUE)).toEqual([])
    const pending = choicesOf(sheet, FIXTURE_ROGUE).find((row) => row.featureId === 'fx-rogue-expertise')
    expect(pending?.pick).toBe(2)
    expect(pending?.kind).toBe('required-pending')
    const chosen = mustSelectChoice(sheet, FIXTURE_ROGUE, 'fx-rogue-expertise', ['stealth', 'perception'])
    expect(choicesOf(chosen, FIXTURE_ROGUE).find((row) => row.featureId === 'fx-rogue-expertise')?.kind).toBe(
      'completed',
    )
    const tooMany = selectChoice(subj(sheet, FIXTURE_ROGUE), FIXTURE_ROGUE, 'fx-rogue-expertise', [
      'stealth',
      'perception',
      'acrobatics',
    ])
    expect(tooMany.ok).toBe(false)
    if (!tooMany.ok) expect(tooMany.errors[0]).toMatch(/at most 2/)
    expect(sheet.classes[0]?.choices['fx-rogue-expertise']).toBeUndefined()
  })
})

describe('Wizard fixture', () => {
  it('uses a spellbook collection and does not use Pact Magic slots', () => {
    const sheet = sheetForFixture(FIXTURE_WIZARD, { level: 1, subclassId: null })
    const snap = spellcastingSnapshot(FIXTURE_WIZARD, 5)
    expect(snap?.collection.kind).toBe('spellbook')
    expect(snap?.preparation.kind).toBe('ability-plus-level')
    expect(snap?.ritual).toBe('book')
    expect(snap?.pactSlots).toBeNull()
    expect(snap?.spellSlots).toEqual([4, 3, 2])
    expect(resourcesOf(sheet, FIXTURE_WIZARD).find((row) => row.id === 'arcane-recovery')?.max).toBe(1)
    const preview = previewEngineProgression(subj(sheet, FIXTURE_WIZARD), FIXTURE_WIZARD, 2)
    expect(preview.ok).toBe(true)
    if (preview.ok) {
      expect(preview.preview.requiredPendingChoices.some((row) => row.choiceId === 'subclass')).toBe(false)
      expect(preview.preview.upcomingRequiredChoices.some((row) => row.choiceId === 'subclass')).toBe(true)
    }
    const reachedSubclassLevel = applyEngineProgression(subj(sheet, FIXTURE_WIZARD), FIXTURE_WIZARD, {
      hpGained: 4,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
    expect(reachedSubclassLevel.ok).toBe(true)
    if (reachedSubclassLevel.ok) {
      expect(reachedSubclassLevel.state.identity.level).toBe(2)
      expect(reachedSubclassLevel.state.classes[0]?.subclassId).toBeNull()
    }
    const tooEarly = selectSubclass(subj(sheet, FIXTURE_WIZARD), FIXTURE_WIZARD, 'fx-wizard-evocation')
    expect(tooEarly.ok).toBe(false)
    const atSubclassLevel = mustSelectSubclass(
      sheetForFixture(FIXTURE_WIZARD, { level: 2, subclassId: null }),
      FIXTURE_WIZARD,
      'fx-wizard-evocation',
    )
    const seeded = sheetForFixture(FIXTURE_WIZARD, { level: 1, subclassId: 'fx-wizard-evocation' })
    const applied = applyEngineProgression(subj(seeded, FIXTURE_WIZARD), FIXTURE_WIZARD, {
      hpGained: 4,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
    expect(atSubclassLevel.classes[0]?.subclassId).toBe('fx-wizard-evocation')
    expect(applied.ok).toBe(true)
    if (applied.ok) {
      expect(applied.state.classes[0]?.subclassId).toBe('fx-wizard-evocation')
      expect(applied.state.spellSlots[1].max).toBe(0)
    }
  })
})

describe('Warlock fixture', () => {
  it('uses Pact Magic instead of a full-caster slot table', () => {
    const sheet = sheetForFixture(FIXTURE_WARLOCK, {
      level: 2,
      subclassId: 'fx-warlock-fiend',
      choices: { 'fx-warlock-invocations': ['agonizing-blast', 'devils-sight'] },
    })
    const snap = spellcastingSnapshot(FIXTURE_WARLOCK, 2)
    expect(snap?.slotProgression).toBe('pact')
    expect(snap?.spellSlots).toBeNull()
    expect(snap?.pactSlots).toEqual({ slotLevel: 1, count: 2 })
    const atFive = spellcastingSnapshot(FIXTURE_WARLOCK, 5)
    expect(atFive?.pactSlots).toEqual({ slotLevel: 3, count: 2 })
    const gated = choicesOf(sheet, FIXTURE_WARLOCK).find((row) => row.featureId === 'fx-warlock-invocations')
    expect(gated?.eligibleOptionIds).not.toContain('lifedrinker')
    const invalid = selectChoice(subj(sheet, FIXTURE_WARLOCK), FIXTURE_WARLOCK, 'fx-warlock-invocations', [
      'agonizing-blast',
      'lifedrinker',
    ])
    expect(invalid.ok).toBe(false)
    if (!invalid.ok) expect(invalid.errors[0]).toMatch(/not currently eligible/)
    expect(sheet.classes[0]?.choices['fx-warlock-invocations']).toEqual(['agonizing-blast', 'devils-sight'])
  })
})

describe('Fighter fixture', () => {
  it('represents Fighting Style, Second Wind and Action Surge', () => {
    const base = sheetForFixture(FIXTURE_FIGHTER, { level: 2 })
    expect(choicesOf(base, FIXTURE_FIGHTER).find((row) => row.featureId === 'fx-fighter-style')?.kind).toBe(
      'required-pending',
    )
    const sheet = mustSelectChoice(base, FIXTURE_FIGHTER, 'fx-fighter-style', ['defence'])
    const resources = resourcesOf(sheet, FIXTURE_FIGHTER)
    expect(resources.find((row) => row.id === 'second-wind')?.max).toBe(1)
    expect(resources.find((row) => row.id === 'action-surge')?.max).toBe(1)
    const spent = spendClassResource(subj(sheet, FIXTURE_FIGHTER), FIXTURE_FIGHTER, 'action-surge')
    expect(spent.ok).toBe(true)
    if (!spent.ok) return
    expect(spent.state.classResourceUsage?.['action-surge']?.used).toBe(1)
    expect(spent.state.channelDivinity.used).toBe(0)
    const at17 = sheetForFixture(FIXTURE_FIGHTER, {
      level: 17,
      subclassId: 'fx-fighter-champion',
      choices: { 'fx-fighter-style': ['archery'] },
    })
    expect(resourcesOf(at17, FIXTURE_FIGHTER).find((row) => row.id === 'action-surge')?.max).toBe(2)
    const mechanics = inspectFeatureMechanics(subj(at17, FIXTURE_FIGHTER), FIXTURE_FIGHTER)
    expect(mechanics.ok).toBe(true)
    if (!mechanics.ok) return
    expect(mechanics.value.some((row) => row.mechanicId === 'extra-attack' && row.ok)).toBe(true)
  })
})
