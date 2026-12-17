import { describe, expect, it } from 'vitest'
import { createDefaultAdrik } from '../../data/defaults.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E, emptySpellSlots } from '../../types.ts'
import { cantripLimit, cantripProgression, toggleCantrip } from '../spellbook.ts'
import { preparedSpellLimit } from '../calculations.ts'
import { applyLongRest } from '../resources.ts'
import { engineReadiness, spellcastingSnapshot, spellcastingView } from './index.ts'
import {
  alwaysPreparedIdsFor,
  cantripProgressionFromSpec,
  preparationLimitFor,
  projectSlotUsage,
} from './spellcasting.ts'
import { ordinarySlotsAt, slotTableEntry, validateRegisteredTables } from './slotTables.ts'
import type { ClassEngineDefinition } from './types.ts'
import {
  FIXTURE_BARD_2014,
  FIXTURE_BARD_2024,
  FIXTURE_CLERIC,
  FIXTURE_CLERIC_2014,
  FIXTURE_DRUID_2014,
  FIXTURE_PALADIN_2014,
  FIXTURE_PALADIN_2024,
  FIXTURE_RANGER_2014,
  FIXTURE_RANGER_2024,
  FIXTURE_SORCERER_2014,
  FIXTURE_THIRD_CASTER,
  FIXTURE_UNSUPPORTED_SPELLCASTING,
  FIXTURE_WARLOCK,
  FIXTURE_WARLOCK_2024,
  FIXTURE_WIZARD,
  FIXTURE_WIZARD_2024,
  asSubject,
  sheetForFixture,
} from './fixtures.ts'

function viewOf(definition: ClassEngineDefinition, options: Parameters<typeof sheetForFixture>[1]) {
  const sheet = sheetForFixture(definition, options)
  const result = spellcastingView(asSubject(sheet, definition), definition)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  if (!result.ok) throw new Error(result.errors.join('; '))
  expect(result.value.kind).toBe('caster')
  if (result.value.kind !== 'caster') throw new Error('expected caster view')
  return { sheet, view: result.value }
}

describe('slot and pact registries', () => {
  it('validates every registered table and covers levels 1–20', () => {
    expect(validateRegisteredTables()).toEqual([])
    expect(ordinarySlotsAt('full-caster-2014', 5)).toEqual([4, 3, 2])
    expect(ordinarySlotsAt('full-caster-2024', 5)).toEqual([4, 3, 2])
    expect(ordinarySlotsAt('half-caster-2014', 1)).toEqual([0])
    expect(ordinarySlotsAt('half-caster-2014', 2)).toEqual([2])
    expect(ordinarySlotsAt('half-caster-2024', 1)).toEqual([2])
    expect(ordinarySlotsAt('third-caster-2014', 2)).toEqual([0])
    expect(ordinarySlotsAt('third-caster-2014', 3)).toEqual([2])
    expect(slotTableEntry('full-caster-2014')?.ruleset).toBe(RULESET_2014_5E)
    expect(slotTableEntry('full-caster-2024')?.ruleset).toBe(RULESET_2024_5E)
    expect(slotTableEntry('full-caster-2014')?.origin).toBe('production')
    expect(slotTableEntry('half-caster-2014')?.origin).toBe('production')
    expect(slotTableEntry('third-caster-2014')?.origin).toBe('architecture-fixture')
  })

  it('does not treat a 2014 table as valid on a 2024 definition', () => {
    const mixed: ClassEngineDefinition = {
      ...FIXTURE_CLERIC,
      spellcasting: {
        ...FIXTURE_CLERIC.spellcasting!,
        slotTableId: 'full-caster-2014',
      },
    }
    const ready = engineReadiness(mixed)
    expect(ready.ok).toBe(false)
    if (!ready.ok) expect(ready.errors.some((error) => error.includes('full-caster-2014'))).toBe(true)
  })

  it('fails readiness when a leftover row still authors spellSlots', () => {
    const leftover: ClassEngineDefinition = {
      ...FIXTURE_WIZARD,
      progression: FIXTURE_WIZARD.progression.map((row) =>
        row.level === 1 ? { ...row, spellSlots: [2] } : row,
      ),
    }
    const ready = engineReadiness(leftover)
    expect(ready.ok).toBe(false)
    if (!ready.ok) expect(ready.errors.some((error) => error.includes('spellSlots'))).toBe(true)
  })

  it('fails readiness when the required table id is missing', () => {
    const ready = engineReadiness(FIXTURE_UNSUPPORTED_SPELLCASTING)
    expect(ready.ok).toBe(false)
    if (!ready.ok) expect(ready.errors.some((error) => error.includes('slotTableId'))).toBe(true)
    const sheet = sheetForFixture(FIXTURE_UNSUPPORTED_SPELLCASTING, { level: 1 })
    const view = spellcastingView(asSubject(sheet, FIXTURE_UNSUPPORTED_SPELLCASTING), FIXTURE_UNSUPPORTED_SPELLCASTING)
    expect(view.ok).toBe(false)
  })
})

describe('preparation limits are independent of slot progression', () => {
  it('gives 2014 Cleric Wis 18 level 5 a cap of 9, not a table 9', () => {
    const { view } = viewOf(FIXTURE_CLERIC_2014, { level: 5, abilities: { wis: 18 } })
    expect(view.preparation.kind).toBe('ability-plus-level')
    expect(view.preparedLimit).toBe(9)
    expect(view.collection.kind).toBe('class-list')
    expect(view.slotMaxes?.slice(0, 3)).toEqual([4, 3, 2])
  })

  it('gives 2024 Cleric Wis 18 level 1 a table cap of 4, not 1+Wis', () => {
    const { view } = viewOf(FIXTURE_CLERIC, {
      level: 1,
      abilities: { wis: 18 },
      choices: { 'fx-cleric-divine-order': ['thaumaturge'] },
    })
    expect(view.preparation.kind).toBe('table')
    expect(view.preparedLimit).toBe(4)
    expect(view.preparedLimit).not.toBe(5)
  })

  it('gives 2014 Paladin Cha 16 level 5 a halved-level cap of 5', () => {
    const { view } = viewOf(FIXTURE_PALADIN_2014, { level: 5, abilities: { cha: 16 } })
    expect(view.preparation.kind).toBe('ability-plus-level')
    expect(view.preparedLimit).toBe(5)
    expect(view.cantrips).toBe('none')
    expect(view.cantripProgression).toEqual({ kind: 'supported', limit: 0 })
    expect(view.cantripLimit).toBe(0)
    expect(view.slotMaxes?.[0]).toBe(4)
    expect(view.slotMaxes?.[1]).toBe(2)
  })

  it('does not give 2014 Ranger Paladin preparation math', () => {
    const { view } = viewOf(FIXTURE_RANGER_2014, { level: 5, abilities: { wis: 18, cha: 16 } })
    expect(view.collection.kind).toBe('known')
    expect(view.preparation.kind).toBe('none')
    expect(view.preparedLimit).toBeNull()
    expect(view.spellsKnownLimit).toBe(4)
    expect(view.slotProgression).toBe('half')
    expect(view.slotMaxes?.[0]).toBe(4)
    expect(view.cantripLimit).toBe(0)
  })

  it('gives 2024 Paladin a table cap, not Cha + level', () => {
    const { view } = viewOf(FIXTURE_PALADIN_2024, { level: 1, abilities: { cha: 18 } })
    expect(view.preparation.kind).toBe('table')
    expect(view.preparedLimit).toBe(2)
    expect(view.preparedLimit).not.toBe(1 + 4)
    expect(view.slotMaxes?.[0]).toBe(2)
  })

  it('does not infer preparation from full/half/third/pact tags', () => {
    const halfPrepare = preparationLimitFor(
      FIXTURE_PALADIN_2014.spellcasting!,
      5,
      () => 3,
      null,
    )
    const halfKnown = preparationLimitFor(FIXTURE_RANGER_2014.spellcasting!, 5, () => 4, null)
    const fullTable = preparationLimitFor(FIXTURE_CLERIC.spellcasting!, 1, () => 4, 4)
    expect(halfPrepare).toBe(5)
    expect(halfKnown).toBeNull()
    expect(fullTable).toBe(4)
  })
})

describe('preparation-change policy', () => {
  it('exposes replace-any, replace-one, and none without requiring kinds to match', () => {
    expect(FIXTURE_CLERIC.spellcasting?.preparationChange).toEqual({
      kind: 'replace',
      trigger: 'long-rest',
      quantity: 'all',
    })
    expect(FIXTURE_PALADIN_2024.spellcasting?.preparationChange).toEqual({
      kind: 'replace',
      trigger: 'long-rest',
      quantity: 1,
    })
    expect(FIXTURE_BARD_2024.spellcasting?.preparationChange).toEqual({
      kind: 'replace',
      trigger: 'class-level',
      quantity: 1,
    })
    expect(FIXTURE_RANGER_2014.spellcasting?.preparation.kind).toBe('none')
    expect(FIXTURE_RANGER_2014.spellcasting?.preparationChange.kind).toBe('none')
    const { view: ranger } = viewOf(FIXTURE_RANGER_2014, { level: 5 })
    expect(ranger.preparationChange.kind).toBe('none')
    expect(ranger.preparedLimit).toBeNull()
  })

  it('refuses a replacement policy when preparation is none', () => {
    const invalid: ClassEngineDefinition = {
      ...FIXTURE_RANGER_2014,
      spellcasting: {
        ...FIXTURE_RANGER_2014.spellcasting!,
        preparationChange: { kind: 'replace', trigger: 'class-level', quantity: 1 },
      },
    }
    const ready = engineReadiness(invalid)
    expect(ready.ok).toBe(false)
    if (!ready.ok) expect(ready.errors.some((error) => /no preparation/i.test(error))).toBe(true)
  })

  it('allows a prepared class to use preparationChange none without dropping its cap', () => {
    const spec = FIXTURE_CLERIC_2014.spellcasting!
    const preparedNone: ClassEngineDefinition = {
      ...FIXTURE_CLERIC_2014,
      spellcasting: { ...spec, preparationChange: { kind: 'none' } },
    }
    expect(engineReadiness(preparedNone).ok).toBe(true)
    const { view } = viewOf(preparedNone, { level: 5, abilities: { wis: 18 } })
    expect(view.preparationChange.kind).toBe('none')
    expect(view.preparedLimit).toBe(9)
    expect(view.preparation.kind).toBe('ability-plus-level')
  })

  it('does not encode known-list replacement as PreparationChange', () => {
    expect(FIXTURE_BARD_2014.spellcasting?.collection.kind).toBe('known')
    expect(FIXTURE_BARD_2014.spellcasting?.preparationChange.kind).toBe('none')
    expect(FIXTURE_SORCERER_2014.spellcasting?.preparationChange.kind).toBe('none')
    const { view } = viewOf(FIXTURE_BARD_2014, { level: 1, abilities: { cha: 16 } })
    expect(view.spellsKnownLimit).toBe(4)
    expect(view.preparedLimit).toBeNull()
  })
})

describe('spell collection, pact, third-caster, always-prepared', () => {
  it('keeps 2014 Wizard book collection separate from its Int + level cap', () => {
    const { view } = viewOf(FIXTURE_WIZARD, { level: 5, abilities: { int: 16 } })
    expect(view.collection.kind).toBe('spellbook')
    expect(view.preparedLimit).toBe(8)
    expect(view.ritual).toBe('book')
    expect(view.slotMaxes?.slice(0, 3)).toEqual([4, 3, 2])
  })

  it('does not reuse the 2024 Cleric prepared column for 2024 Wizard', () => {
    const { view: wizard } = viewOf(FIXTURE_WIZARD_2024, { level: 5, abilities: { int: 18 } })
    const { view: cleric } = viewOf(FIXTURE_CLERIC, {
      level: 5,
      abilities: { wis: 18 },
      choices: { 'fx-cleric-divine-order': ['thaumaturge'] },
    })
    expect(wizard.collection.kind).toBe('spellbook')
    expect(wizard.preparedLimit).toBe(8)
    expect(cleric.preparedLimit).toBe(9)
    expect(wizard.slotProgression).toBe('full')
  })

  it('keeps Pact Magic off ordinary slot maxes', () => {
    const { view } = viewOf(FIXTURE_WARLOCK, {
      level: 5,
      subclassId: 'fx-warlock-fiend',
      choices: { 'fx-warlock-invocations': ['agonizing-blast', 'devils-sight'] },
    })
    expect(view.slotProgression).toBe('pact')
    expect(view.slotMaxes).toBeNull()
    expect(view.pact).toEqual({ slotLevel: 3, count: 2 })
    expect(view.preparation.kind).toBe('none')
    const snap = spellcastingSnapshot(FIXTURE_WARLOCK, 2)
    expect(snap?.spellSlots).toBeNull()
    expect(snap?.pactSlots).toEqual({ slotLevel: 1, count: 2 })
    const { view: warlock2024 } = viewOf(FIXTURE_WARLOCK_2024, { level: 5, abilities: { cha: 16 } })
    expect(warlock2024.pact).toEqual({ slotLevel: 3, count: 2 })
    expect(warlock2024.slotMaxes).toBeNull()
    expect(warlock2024.preparation.kind).toBe('table')
  })

  it('uses the third-caster table and a known list, with zero cantrips before class 3', () => {
    const atOne = viewOf(FIXTURE_THIRD_CASTER, { level: 1 })
    expect(atOne.view.slotMaxes?.[0]).toBe(0)
    expect(atOne.view.cantripProgression).toEqual({ kind: 'supported', limit: 0 })
    expect(atOne.view.cantripLimit).toBe(0)
    expect(atOne.view.cantrips).toBe('table')
    const atThree = viewOf(FIXTURE_THIRD_CASTER, { level: 3 })
    expect(atThree.view.slotMaxes?.[0]).toBe(2)
    expect(atThree.view.cantripProgression).toEqual({ kind: 'supported', limit: 2 })
    expect(atThree.view.cantripLimit).toBe(2)
    expect(atThree.view.spellsKnownLimit).toBe(3)
    expect(atThree.view.preparedLimit).toBeNull()
  })

  it('lists always-prepared grants from granted features and excludes them from the ordinary count', () => {
    const sheet = sheetForFixture(FIXTURE_CLERIC, {
      level: 3,
      subclassId: 'fx-cleric-life',
      choices: { 'fx-cleric-divine-order': ['thaumaturge'] },
    })
    sheet.preparedSpellIds = ['bless', 'cure-wounds']
    const result = spellcastingView(asSubject(sheet, FIXTURE_CLERIC), FIXTURE_CLERIC)
    expect(result.ok).toBe(true)
    if (!result.ok || result.value.kind !== 'caster') return
    expect(result.value.alwaysPreparedIds).toEqual(['cure-wounds'])
    expect(result.value.ordinaryPreparedIds).toEqual(['bless'])
    expect(result.value.ordinaryPreparedCount).toBe(1)
    expect(alwaysPreparedIdsFor(sheet, FIXTURE_CLERIC, 2)).toEqual([])
  })

  it('reports over-cap prepared ids without deleting them', () => {
    const sheet = sheetForFixture(FIXTURE_CLERIC, {
      level: 1,
      choices: { 'fx-cleric-divine-order': ['thaumaturge'] },
    })
    sheet.preparedSpellIds = ['bless', 'cure-wounds', 'guiding-bolt', 'healing-word', 'shield-of-faith']
    const result = spellcastingView(asSubject(sheet, FIXTURE_CLERIC), FIXTURE_CLERIC)
    expect(result.ok).toBe(true)
    if (!result.ok || result.value.kind !== 'caster') return
    expect(result.value.preparedLimit).toBe(4)
    expect(result.value.ordinaryPreparedCount).toBe(5)
    expect(result.value.issues.some((issue) => issue.includes('exceeds'))).toBe(true)
    expect(sheet.preparedSpellIds).toHaveLength(5)
  })
})

describe('cantrip limits and live fail-open correction', () => {
  it('uses the 2014 Cleric table for Adrik and does not return 99', () => {
    const adrik = createDefaultAdrik()
    expect(cantripProgression(adrik, RULESET_2014_5E)).toEqual({ kind: 'supported', limit: 4 })
    expect(cantripLimit(adrik, RULESET_2014_5E)).toBe(4)
    const { view } = viewOf(FIXTURE_CLERIC_2014, { level: 5, abilities: { wis: 18 } })
    expect(view.cantripProgression).toEqual({ kind: 'supported', limit: 4 })
    expect(view.cantripLimit).toBe(4)
    expect(view.cantrips).toBe('table')
  })

  it('distinguishes a supported zero from an unsupported missing table', () => {
    const { view } = viewOf(FIXTURE_PALADIN_2014, { level: 5 })
    expect(view.cantripProgression).toEqual({ kind: 'supported', limit: 0 })
    expect(view.cantrips).toBe('none')
    const { view: tableZero } = viewOf(FIXTURE_THIRD_CASTER, { level: 1 })
    expect(tableZero.cantripProgression).toEqual({ kind: 'supported', limit: 0 })
    expect(tableZero.cantrips).toBe('table')
    expect(
      cantripProgressionFromSpec(
        { ...FIXTURE_CLERIC_2014.spellcasting!, cantrips: 'table' },
        null,
      ),
    ).toEqual({ kind: 'unsupported' })
  })

  it('rejects a 2014 subject against the 2024 Cleric definition', () => {
    const adrik = createDefaultAdrik()
    const mixed = spellcastingView({ state: adrik, ruleset: RULESET_2014_5E }, FIXTURE_CLERIC)
    expect(mixed.ok).toBe(false)
  })
})

describe('derived slot usage stays off the sheet', () => {
  it('clamps stored used to derived maxes without writing CharacterState.spellSlots', () => {
    const stored = emptySpellSlots()
    stored[3] = { max: 2, used: 2 }
    const projected = projectSlotUsage(stored, [4, 3, 3, 0, 0, 0, 0, 0, 0])
    expect(projected[3]).toEqual({ max: 3, used: 2 })
    const { sheet } = viewOf(FIXTURE_WIZARD, { level: 5, subclassId: 'fx-wizard-evocation' })
    expect(sheet.spellSlots[1].max).toBe(0)
    expect(sheet.version).toBe(DATA_VERSION)
  })
})

describe('live Adrik 2014 path is unchanged by the engine view', () => {
  it('keeps prepared cap 9, empty prepared ids, and unrestricted togglePrepared/long rest', () => {
    const adrik = createDefaultAdrik()
    expect(preparedSpellLimit(adrik, RULESET_2014_5E)).toBe(9)
    expect(adrik.preparedSpellIds).toEqual([])
    expect(adrik.knownCantripIds).toEqual(['light', 'sacred-flame', 'thaumaturgy'])
    expect(cantripLimit(adrik, RULESET_2014_5E)).toBe(4)
    const fourth = toggleCantrip(adrik, 'guidance', RULESET_2014_5E)
    expect(fourth.ok).toBe(true)
    const long = applyLongRest(adrik, true, true, RULESET_2014_5E)
    expect(long.spellSlots[1].used).toBe(0)
    expect(long.preparedSpellIds).toEqual([])
  })
})

describe('other 2014/2024 shaped fixtures', () => {
  it('covers Druid, Bard, Sorcerer, and 2024 Ranger without class-name branches', () => {
    expect(viewOf(FIXTURE_DRUID_2014, { level: 5, abilities: { wis: 16 } }).view.preparedLimit).toBe(8)
    expect(viewOf(FIXTURE_BARD_2024, { level: 1 }).view.preparationChange).toEqual({
      kind: 'replace',
      trigger: 'class-level',
      quantity: 1,
    })
    expect(viewOf(FIXTURE_SORCERER_2014, { level: 1 }).view.preparedLimit).toBeNull()
    const ranger2024 = viewOf(FIXTURE_RANGER_2024, { level: 5 }).view
    expect(ranger2024.preparedLimit).toBe(6)
    expect(ranger2024.preparationChange).toEqual({
      kind: 'replace',
      trigger: 'long-rest',
      quantity: 1,
    })
  })
})

describe('engine save DC uses the definition ability', () => {
  it('matches Adrik numbers on the 2014 Cleric fixture', () => {
    const { view } = viewOf(FIXTURE_CLERIC_2014, { level: 5, abilities: { wis: 18 } })
    expect(view.saveDc).toBe(15)
    expect(view.spellAttack).toBe(7)
    expect(view.ability).toBe('wis')
  })
})
