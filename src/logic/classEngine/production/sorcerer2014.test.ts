import { describe, expect, it } from 'vitest'
import { classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import { parseCharacter, toBackup } from '../../validate.ts'
import {
  applyCharacterConvertSlot,
  applyCharacterCreateSlot,
  applyCharacterRest,
  applyEngineSheetMigration,
  characterEffectiveAc,
  previewCharacterProgression,
} from '../../classAutomation.ts'
import {
  asSubject,
  convertSlotToPoints,
  createSlotFromPoints,
  engineReadiness,
  listClassResources,
  productionClassDefinitions,
  requiredPendingChoices,
  resolveFeatures,
  selectChoice,
  sheetForFixture,
  SORCERER_2014,
  spellcastingView,
  spendClassResource,
} from '../index.ts'
import { engineDefinitionFor } from './index.ts'

function draconic(level: number, extra?: Partial<CharacterState>): CharacterState {
  const sheet = sheetForFixture(SORCERER_2014, {
    level,
    subclassId: 'sorcerer-draconic',
    choices: {
      'sorcerer-class-skills': ['arcana', 'persuasion'],
      'sorcerer-draconic-ancestor': ['red'],
      ...(level >= 3 ? { 'sorcerer-metamagic': ['twinned', 'quickened'] } : {}),
    },
    abilities: { cha: 16, con: 14 },
    name: 'Synthetic Draconic Sorcerer',
  })
  return extra ? { ...sheet, ...extra } : sheet
}

function viewOf(state: CharacterState) {
  const result = spellcastingView(asSubject(state, SORCERER_2014), SORCERER_2014)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  if (!result.ok || result.value.kind !== 'caster') throw new Error('expected caster view')
  return result.value
}

describe('production 2014 Sorcerer', () => {
  it('is the live 2014 Sorcerer with both PHB origins implemented', () => {
    expect(SORCERER_2014.origin).toBe('production')
    expect(engineDefinitionFor('sorcerer', RULESET_2014_5E)).toBe(SORCERER_2014)
    expect(engineDefinitionFor('sorcerer', RULESET_2024_5E)).toBeNull()
    expect(productionClassDefinitions().includes(SORCERER_2014)).toBe(true)
    expect(classDefinition('sorcerer', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('sorcerer', 'sorcerer-draconic', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('sorcerer', 'sorcerer-wild', RULESET_2014_5E)?.implemented).toBe(true)
    const ready = engineReadiness(SORCERER_2014)
    expect(ready.ok, ready.ok ? '' : ready.errors.join('; ')).toBe(true)
  })

  it('uses full-caster known spells and Charisma', () => {
    expect(viewOf(draconic(1)).ability).toBe('cha')
    expect(viewOf(draconic(1)).slotMaxes?.[0]).toBe(2)
    expect(viewOf(draconic(5)).slotMaxes?.[2]).toBe(2)
    expect(viewOf(draconic(1)).spellsKnownLimit).toBe(2)
    expect(viewOf(draconic(1)).cantripLimit).toBe(4)
    expect(viewOf(draconic(10)).cantripLimit).toBe(6)
  })

  it('requires Metamagic at 3 and grows the pick at 10 and 17', () => {
    const three = draconic(3, {
      classes: [
        {
          classId: 'sorcerer',
          subclassId: 'sorcerer-draconic',
          levels: 3,
          choices: {
            'sorcerer-class-skills': ['arcana', 'persuasion'],
            'sorcerer-draconic-ancestor': ['red'],
          },
        },
      ],
    })
    const pending = requiredPendingChoices(asSubject(three, SORCERER_2014), SORCERER_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'sorcerer-metamagic')).toBe(true)
    const chosen = selectChoice(asSubject(three, SORCERER_2014), SORCERER_2014, 'sorcerer-metamagic', [
      'twinned',
      'quickened',
    ])
    expect(chosen.ok).toBe(true)
    const ten = draconic(10)
    const tenChoices = requiredPendingChoices(asSubject(ten, SORCERER_2014), SORCERER_2014)
    expect(tenChoices.ok && tenChoices.value.some((row) => row.featureId === 'sorcerer-metamagic')).toBe(true)
  })

  it('creates additional slots beside the table and can convert created or ordinary slots into points', () => {
    const sheet = applyEngineSheetMigration(draconic(5), RULESET_2014_5E)
    const tableMax = sheet.spellSlots[1].max
    const created = createSlotFromPoints(sheet, SORCERER_2014, 1)
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.state.createdSpellSlots?.[1]).toBe(1)
    expect(created.state.spellSlots[1].max).toBe(tableMax)
    expect(created.state.spellSlots[1].used).toBe(0)
    const convertedOrdinary = convertSlotToPoints(created.state, SORCERER_2014, 1)
    expect(convertedOrdinary.ok).toBe(true)
    if (!convertedOrdinary.ok) return
    expect(convertedOrdinary.state.spellSlots[1].used).toBe(1)
    expect(convertedOrdinary.state.createdSpellSlots?.[1]).toBe(1)
    const emptied = {
      ...convertedOrdinary.state,
      spellSlots: { ...convertedOrdinary.state.spellSlots, 1: { max: tableMax, used: tableMax } },
    }
    const convertedCreated = convertSlotToPoints(emptied, SORCERER_2014, 1)
    expect(convertedCreated.ok).toBe(true)
    if (!convertedCreated.ok) return
    expect(convertedCreated.state.createdSpellSlots).toBeUndefined()
    const atMax = convertSlotToPoints(sheet, SORCERER_2014, 1)
    expect(atMax.ok).toBe(false)
    const liveCreate = applyCharacterCreateSlot(sheet, RULESET_2014_5E, 1)
    expect(liveCreate.ok).toBe(true)
    const liveConvert = applyCharacterConvertSlot(sheet, RULESET_2014_5E, 1)
    expect(liveConvert.ok).toBe(false)
  })

  it('round-trips created slots through backup parse', () => {
    const base = applyEngineSheetMigration(draconic(5), RULESET_2014_5E)
    const created = createSlotFromPoints(base, SORCERER_2014, 1)
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const backup = toBackup(created.state, '2026-12-18T00:00:00.000Z', RULESET_2014_5E)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.createdSpellSlots?.[1]).toBe(1)
    expect(parsed?.spellSlots[1].used).toBe(0)
  })

  it('grants Draconic features and spends sorcery points as a resource', () => {
    const ids = resolveFeatures(asSubject(draconic(6), SORCERER_2014), SORCERER_2014)
    expect(ids.ok && ids.value.some((row) => row.id === 'sorcerer-draconic-ancestor')).toBe(true)
    const resources = listClassResources(asSubject(draconic(2), SORCERER_2014), SORCERER_2014)
    expect(resources.ok && resources.value.some((row) => row.id === 'sorcerer-sorcery-points')).toBe(true)
    const spent = spendClassResource(asSubject(draconic(2), SORCERER_2014), SORCERER_2014, 'sorcerer-sorcery-points')
    expect(spent.ok).toBe(true)
  })

  it('restores up to 4 Sorcery Points on a short rest at Sorcerer 20 only, and all on long rest', () => {
    const nineteen = spendClassResource(asSubject(draconic(19), SORCERER_2014), SORCERER_2014, 'sorcerer-sorcery-points', 6)
    expect(nineteen.ok).toBe(true)
    if (!nineteen.ok) return
    const short19 = applyCharacterRest(nineteen.state, 'short', RULESET_2014_5E)
    expect(short19.classResourceUsage?.['sorcerer-sorcery-points']?.used).toBe(6)

    const twenty = spendClassResource(asSubject(draconic(20), SORCERER_2014), SORCERER_2014, 'sorcerer-sorcery-points', 6)
    expect(twenty.ok).toBe(true)
    if (!twenty.ok) return
    const short20 = applyCharacterRest(twenty.state, 'short', RULESET_2014_5E)
    expect(short20.classResourceUsage?.['sorcerer-sorcery-points']?.used).toBe(2)

    const short20Low = applyCharacterRest(short20, 'short', RULESET_2014_5E)
    expect(short20Low.classResourceUsage?.['sorcerer-sorcery-points']?.used).toBe(0)

    const long20 = applyCharacterRest(twenty.state, 'long', RULESET_2014_5E)
    expect(long20.classResourceUsage?.['sorcerer-sorcery-points']?.used).toBe(0)
  })

  it('calculates Draconic Resilience unarmoured AC as 13 + Dex, respects armour and overrides, and includes +1 HP in level-up preview', () => {
    const unarmoured = draconic(3, {
      abilities: { str: 8, dex: 16, con: 14, int: 10, wis: 12, cha: 16 },
      equipment: [],
    })
    expect(characterEffectiveAc(unarmoured, RULESET_2014_5E)).toBe(16)

    const overridden = { ...unarmoured, ac: 19, overrides: { ...unarmoured.overrides, ac: true } }
    expect(characterEffectiveAc(overridden, RULESET_2014_5E)).toBe(19)

    const armoured = {
      ...unarmoured,
      equipment: [
        {
          id: 'a1',
          name: 'Chain Mail',
          category: 'armor' as const,
          description: '',
          armorKind: 'heavy' as const,
          armorBase: 16,
          damage: '',
          damageType: '',
          properties: '',
          finesse: false,
          ranged: false,
          magicalBonus: 0,
          proficient: true,
          equipped: true,
          attuned: false,
          quantity: 1,
          notes: '',
          attackBonusNote: '',
          charges: 0,
          maxCharges: 0,
          attunementRequired: false,
        },
      ],
    }
    expect(characterEffectiveAc(armoured, RULESET_2014_5E)).toBe(16)

    const wild = {
      ...sheetForFixture(SORCERER_2014, {
        level: 3,
        subclassId: 'sorcerer-wild',
        abilities: { str: 8, dex: 16, con: 14, int: 10, wis: 12, cha: 16 },
        choices: { 'sorcerer-class-skills': ['arcana', 'persuasion'], 'sorcerer-metamagic': ['quickened', 'subtle'] },
      }),
      equipment: [],
    }
    expect(characterEffectiveAc(wild, RULESET_2014_5E)).toBe(13)

    const preview = previewCharacterProgression(unarmoured, RULESET_2014_5E)
    expect(preview?.hpFormula).toContain('Draconic Resilience')
    expect(preview?.hpAverage).toBe(4 + 2 + 1)
  })
})
