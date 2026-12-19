import { describe, expect, it } from 'vitest'
import { classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import { parseCharacter, toBackup } from '../../validate.ts'
import { applyCharacterConvertSlot, applyCharacterCreateSlot, applyEngineSheetMigration } from '../../classAutomation.ts'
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
})
