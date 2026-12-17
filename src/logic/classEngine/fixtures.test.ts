import { describe, expect, it } from 'vitest'
import { classCatalog, classDefinition } from '../../data/classCatalog.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../../types.ts'
import {
  applyEngineProgression,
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

describe('architecture fixtures are not production content', () => {
  it('keeps every fixture origin distinct from the live catalog', () => {
    expect(ALL_ARCHITECTURE_FIXTURES).toHaveLength(6)
    for (const fixture of ALL_ARCHITECTURE_FIXTURES) {
      expect(fixture.origin).toBe('architecture-fixture')
      expect(fixture.progression).toHaveLength(20)
      expect(classCatalog(fixture.ruleset).some((row) => row.notes === fixture.notes)).toBe(false)
    }
    expect(classDefinition('barbarian', RULESET_2014_5E)?.implemented).toBe(false)
    expect(classDefinition('rogue', RULESET_2014_5E)?.implemented).toBe(false)
    expect(classDefinition('wizard', RULESET_2014_5E)?.implemented).toBe(false)
    expect(classDefinition('warlock', RULESET_2014_5E)?.implemented).toBe(false)
    expect(classDefinition('fighter', RULESET_2014_5E)?.implemented).toBe(false)
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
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
    expect(snap?.prepared).toBe('table')
    expect(snap?.preparedSpells).toBe(4)
    expect(snap?.slotProgression).toBe('full')
    expect(snap?.spellSlots).toEqual([2])
    expect(resolveFeatures(sheet, FIXTURE_CLERIC).some((f) => f.id === 'fx-life-disciple')).toBe(true)
    expect(listClassResources(sheet, FIXTURE_CLERIC).some((row) => row.id === 'fixture-channel')).toBe(true)
  })
})

describe('Barbarian fixture', () => {
  it('represents Rage as a table resource plus a mechanic reference', () => {
    const sheet = sheetForFixture(FIXTURE_BARBARIAN, { level: 1 })
    const rage = listClassResources(sheet, FIXTURE_BARBARIAN).find((row) => row.id === 'rage')
    expect(rage?.max).toBe(2)
    expect(rage?.recharge).toEqual({ short: 'none', long: 'all' })
    const mechanics = inspectFeatureMechanics(sheet, FIXTURE_BARBARIAN)
    expect(mechanics.some((row) => row.mechanicId === 'rage-while-active' && row.ok)).toBe(true)
    expect(mechanics.some((row) => row.mechanicId === 'unarmoured-defence' && row.ok)).toBe(true)
    const atTwelve = sheetForFixture(FIXTURE_BARBARIAN, { level: 12, subclassId: 'fx-barb-berserker' })
    expect(listClassResources(atTwelve, FIXTURE_BARBARIAN).find((row) => row.id === 'rage')?.max).toBe(5)
    expect(spellcastingSnapshot(FIXTURE_BARBARIAN, 12)).toBeNull()
  })
})

describe('Rogue fixture', () => {
  it('represents Sneak Attack as a mechanic and Expertise as a multi-pick choice', () => {
    const sheet = sheetForFixture(FIXTURE_ROGUE, { level: 1 })
    const sneak = resolveFeatures(sheet, FIXTURE_ROGUE).find((f) => f.id === 'fx-rogue-sneak')
    expect(sneak?.mechanics[0]?.mechanicId).toBe('sneak-attack-dice')
    expect(listClassResources(sheet, FIXTURE_ROGUE)).toEqual([])
    const pending = resolveChoices(sheet, FIXTURE_ROGUE).find((row) => row.featureId === 'fx-rogue-expertise')
    expect(pending?.pick).toBe(2)
    expect(pending?.kind).toBe('required-pending')
    const chosen = selectChoice(sheet, 'fx-rogue-expertise', ['stealth', 'perception'])
    expect(resolveChoices(chosen, FIXTURE_ROGUE).find((row) => row.featureId === 'fx-rogue-expertise')?.kind).toBe(
      'completed',
    )
    const tooMany = selectChoice(sheet, 'fx-rogue-expertise', ['stealth', 'perception', 'acrobatics'])
    expect(resolveChoices(tooMany, FIXTURE_ROGUE).find((row) => row.featureId === 'fx-rogue-expertise')?.kind).toBe(
      'invalid',
    )
  })
})

describe('Wizard fixture', () => {
  it('uses a spellbook prepared model and does not use Pact Magic slots', () => {
    const sheet = sheetForFixture(FIXTURE_WIZARD, { level: 1, subclassId: null })
    const snap = spellcastingSnapshot(FIXTURE_WIZARD, 5)
    expect(snap?.prepared).toBe('spellbook')
    expect(snap?.ritual).toBe('book')
    expect(snap?.pactSlots).toBeNull()
    expect(snap?.spellSlots).toEqual([4, 3, 2])
    expect(listClassResources(sheet, FIXTURE_WIZARD).find((row) => row.id === 'arcane-recovery')?.max).toBe(1)
    const preview = previewEngineProgression(sheet, FIXTURE_WIZARD, 2)
    expect(preview.ok).toBe(true)
    if (preview.ok) {
      expect(preview.preview.requiredPendingChoices.some((row) => row.choiceId === 'subclass')).toBe(true)
    }
    expect(
      applyEngineProgression(sheet, FIXTURE_WIZARD, {
        hpGained: 4,
        asiNotes: '',
        notes: '',
        date: '2026-12-17',
      }).ok,
    ).toBe(false)
    const withSubclass = selectSubclass(sheet, 'fx-wizard-evocation')
    const applied = applyEngineProgression(withSubclass, FIXTURE_WIZARD, {
      hpGained: 4,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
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
    const gated = resolveChoices(sheet, FIXTURE_WARLOCK).find((row) => row.featureId === 'fx-warlock-invocations')
    expect(gated?.eligibleOptionIds).not.toContain('lifedrinker')
    const invalid = selectChoice(sheet, 'fx-warlock-invocations', ['agonizing-blast', 'lifedrinker'])
    expect(resolveChoices(invalid, FIXTURE_WARLOCK).find((row) => row.featureId === 'fx-warlock-invocations')?.kind).toBe(
      'invalid',
    )
  })
})

describe('Fighter fixture', () => {
  it('represents Fighting Style, Second Wind and Action Surge', () => {
    const base = sheetForFixture(FIXTURE_FIGHTER, { level: 2 })
    expect(resolveChoices(base, FIXTURE_FIGHTER).find((row) => row.featureId === 'fx-fighter-style')?.kind).toBe(
      'required-pending',
    )
    const sheet = selectChoice(base, 'fx-fighter-style', ['defence'])
    const resources = listClassResources(sheet, FIXTURE_FIGHTER)
    expect(resources.find((row) => row.id === 'second-wind')?.max).toBe(1)
    expect(resources.find((row) => row.id === 'action-surge')?.max).toBe(1)
    const spent = spendClassResource(sheet, FIXTURE_FIGHTER, 'action-surge')
    expect(spent.classResourceUsage?.['action-surge']?.used).toBe(1)
    expect(spent.channelDivinity.used).toBe(0)
    const at17 = sheetForFixture(FIXTURE_FIGHTER, {
      level: 17,
      subclassId: 'fx-fighter-champion',
      choices: { 'fx-fighter-style': ['archery'] },
    })
    expect(listClassResources(at17, FIXTURE_FIGHTER).find((row) => row.id === 'action-surge')?.max).toBe(2)
    expect(inspectFeatureMechanics(at17, FIXTURE_FIGHTER).some((row) => row.mechanicId === 'extra-attack' && row.ok)).toBe(
      true,
    )
  })
})
