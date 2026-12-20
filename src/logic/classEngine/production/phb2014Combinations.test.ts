/**
 * Large-scale 2014 PHB combinatorial coverage.
 *
 * Walks every production class × subclass through creation, mandatory choices,
 * spell deficits, live level-up 1–20, rest recovery, backup, and isolation.
 * Expected slot/pact numbers are copied from the 2014 PHB tables, not from
 * the engine registry, so a corrupted table fails this file.
 */

import { describe, expect, it } from 'vitest'
import { createDefaultAdrik } from '../../../data/adrikFixture.ts'
import {
  allClassListSpells,
  isSpellOnAnyClassList,
  isSpellOnList,
  spellsOnList,
} from '../../../data/spellLibrary.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState, LibrarySpell } from '../../../types.ts'
import {
  applyCharacterProgression,
  applyCharacterRest,
  applyKnownSpell,
  applyMagicalSecret,
  applyPreparedCantrip,
  applySpellbookSpell,
  characterSavingThrowProficient,
  listCharacterResources,
  previewCharacterProgression,
  resolveClassAutomation,
  restoreCharacterResource,
  spendCharacterResource,
} from '../../classAutomation.ts'
import { canCompleteCreation } from '../../choiceCompletion.ts'
import { applyIndependentSkillTick } from '../../skillProficiencySources.ts'
import { parseCharacter, toBackup } from '../../validate.ts'
import {
  asSubject,
  bardMagicalSecretsAt,
  engineDefinitionFor,
  engineReadiness,
  listClassResources,
  moonWildShapeCrAt,
  ordinarySlotsAt,
  productionClassDefinitions,
  requiredPendingChoices,
  resolveFeatures,
  selectChoice,
  selectSubclass,
  sheetForFixture,
  spellcastingView,
  SUBCLASS_CHOICE_ID,
  wildShapeLimitsAt,
} from '../index.ts'
import type { ChoiceStatus, ClassEngineDefinition } from '../types.ts'

const PHB_HIT_DIE: Record<string, number> = {
  barbarian: 12,
  bard: 8,
  cleric: 8,
  druid: 8,
  fighter: 10,
  monk: 8,
  paladin: 10,
  ranger: 10,
  rogue: 8,
  sorcerer: 6,
  warlock: 8,
  wizard: 6,
}

const PHB_SAVES: Record<string, string[]> = {
  barbarian: ['str', 'con'],
  bard: ['dex', 'cha'],
  cleric: ['wis', 'cha'],
  druid: ['int', 'wis'],
  fighter: ['str', 'con'],
  monk: ['str', 'dex'],
  paladin: ['wis', 'cha'],
  ranger: ['str', 'dex'],
  rogue: ['dex', 'int'],
  sorcerer: ['con', 'cha'],
  warlock: ['wis', 'cha'],
  wizard: ['int', 'wis'],
}

const PHB_SUBCLASS_LEVEL: Record<string, number> = {
  barbarian: 3,
  bard: 3,
  cleric: 1,
  druid: 2,
  fighter: 3,
  monk: 3,
  paladin: 3,
  ranger: 3,
  rogue: 3,
  sorcerer: 1,
  warlock: 1,
  wizard: 2,
}

/** PHB full-caster Spellcasting table (Bard, Cleric, Druid, Sorcerer, Wizard). */
const PHB_FULL_CASTER: Record<number, number[]> = {
  1: [2],
  2: [3],
  3: [4, 2],
  4: [4, 3],
  5: [4, 3, 2],
  6: [4, 3, 3],
  7: [4, 3, 3, 1],
  8: [4, 3, 3, 2],
  9: [4, 3, 3, 3, 1],
  10: [4, 3, 3, 3, 2],
  11: [4, 3, 3, 3, 2, 1],
  12: [4, 3, 3, 3, 2, 1],
  13: [4, 3, 3, 3, 2, 1, 1],
  14: [4, 3, 3, 3, 2, 1, 1],
  15: [4, 3, 3, 3, 2, 1, 1, 1],
  16: [4, 3, 3, 3, 2, 1, 1, 1],
  17: [4, 3, 3, 3, 2, 1, 1, 1, 1],
  18: [4, 3, 3, 3, 3, 1, 1, 1, 1],
  19: [4, 3, 3, 3, 3, 2, 1, 1, 1],
  20: [4, 3, 3, 3, 3, 2, 2, 1, 1],
}

/** PHB Paladin / Ranger half-caster table. */
const PHB_HALF_CASTER: Record<number, number[]> = {
  1: [0],
  2: [2],
  3: [3],
  4: [3],
  5: [4, 2],
  6: [4, 2],
  7: [4, 3],
  8: [4, 3],
  9: [4, 3, 2],
  10: [4, 3, 2],
  11: [4, 3, 3],
  12: [4, 3, 3],
  13: [4, 3, 3, 1],
  14: [4, 3, 3, 1],
  15: [4, 3, 3, 2],
  16: [4, 3, 3, 2],
  17: [4, 3, 3, 3, 1],
  18: [4, 3, 3, 3, 1],
  19: [4, 3, 3, 3, 2],
  20: [4, 3, 3, 3, 2],
}

/** PHB Eldritch Knight / Arcane Trickster table. */
const PHB_THIRD_CASTER: Record<number, number[]> = {
  1: [0],
  2: [0],
  3: [2],
  4: [3],
  5: [3],
  6: [3],
  7: [4, 2],
  8: [4, 2],
  9: [4, 2],
  10: [4, 3],
  11: [4, 3],
  12: [4, 3],
  13: [4, 3, 2],
  14: [4, 3, 2],
  15: [4, 3, 2],
  16: [4, 3, 3],
  17: [4, 3, 3],
  18: [4, 3, 3],
  19: [4, 3, 3, 1],
  20: [4, 3, 3, 1],
}

/** PHB Pact Magic: slot level and count. */
const PHB_PACT: Record<number, { slotLevel: number; count: number }> = {
  1: { slotLevel: 1, count: 1 },
  2: { slotLevel: 1, count: 2 },
  3: { slotLevel: 2, count: 2 },
  5: { slotLevel: 3, count: 2 },
  7: { slotLevel: 4, count: 2 },
  9: { slotLevel: 5, count: 2 },
  11: { slotLevel: 5, count: 3 },
  17: { slotLevel: 5, count: 4 },
}

const COMBOS = productionClassDefinitions(RULESET_2014_5E).flatMap((definition) =>
  definition.subclasses.map((subclass) => ({
    definition,
    subclassId: subclass.id,
    label: `${definition.name} / ${subclass.name}`,
  })),
)

function padSlots(vector: number[]): number[] {
  const out = [...vector]
  while (out.length < 9) out.push(0)
  return out
}

function pactAt(level: number): { slotLevel: number; count: number } {
  let current = PHB_PACT[1]!
  for (let n = 1; n <= level; n += 1) {
    if (PHB_PACT[n]) current = PHB_PACT[n]!
  }
  return current
}

function sheetOf(definition: ClassEngineDefinition, subclassId: string | null, level: number): CharacterState {
  return sheetForFixture(definition, {
    level,
    subclassId: level >= definition.subclassLevel ? subclassId : null,
    abilities: { str: 16, dex: 16, con: 16, int: 16, wis: 16, cha: 16 },
    name: `Combo ${definition.id}`,
  })
}

function featuresOf(definition: ClassEngineDefinition, state: CharacterState) {
  const result = resolveFeatures(asSubject(state, definition), definition)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  return result.ok ? result.value : []
}

function pendingOf(definition: ClassEngineDefinition, state: CharacterState): ChoiceStatus[] {
  const result = requiredPendingChoices(asSubject(state, definition), definition)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  return result.ok ? result.value : []
}

function completeRequiredChoices(
  definition: ClassEngineDefinition,
  state: CharacterState,
  subclassId: string,
): CharacterState {
  let next = state
  for (let step = 0; step < 40; step += 1) {
    if (
      classLevel(next) >= definition.subclassLevel &&
      next.classes[0]?.subclassId !== subclassId
    ) {
      const chosen = selectSubclass(asSubject(next, definition), definition, subclassId)
      expect(chosen.ok, chosen.ok ? '' : chosen.errors.join('; ')).toBe(true)
      if (!chosen.ok) return next
      next = chosen.state
    }
    const pending = pendingOf(definition, next)
    if (!pending.length) return next
    const row = pending.find((choice) => choice.eligibleOptionIds.length >= choice.pick - choice.selected.length) ?? pending[0]
    if (!row) return next
    if (row.choiceId === SUBCLASS_CHOICE_ID || row.featureId === SUBCLASS_CHOICE_ID) {
      const chosen = selectSubclass(asSubject(next, definition), definition, subclassId)
      expect(chosen.ok, `${definition.id}: ${chosen.ok ? '' : chosen.errors.join('; ')}`).toBe(true)
      if (!chosen.ok) return next
      next = chosen.state
      continue
    }
    let eligible = [...row.eligibleOptionIds]
    const need = row.pick - row.selected.length
    const unusedEligible = () => eligible.filter((id) => !row.selected.includes(id))
    if (unusedEligible().length < need) {
      for (const id of row.allOptionIds) {
        if (eligible.includes(id) || row.selected.includes(id)) continue
        next = applyIndependentSkillTick(next, id, true)
        const refreshed = pendingOf(definition, next).find((choice) => choice.featureId === row.featureId)
        eligible = refreshed?.eligibleOptionIds ?? eligible
        if (unusedEligible().length >= need) break
      }
    }
    const selected = [...row.selected]
    for (const id of eligible) {
      if (selected.length >= row.pick) break
      if (!selected.includes(id)) selected.push(id)
    }
    expect(
      selected.length,
      `${definition.id} ${row.featureId}: need ${row.pick}, eligible ${eligible.join(',')}`,
    ).toBe(row.pick)
    const applied = selectChoice(asSubject(next, definition), definition, row.featureId, selected)
    expect(applied.ok, applied.ok ? '' : `${row.featureId}: ${applied.errors.join('; ')}`).toBe(true)
    if (!applied.ok) return next
    next = applied.state
  }
  expect(pendingOf(definition, next), `${definition.id} still pending after 40 choice steps`).toEqual([])
  return next
}

function classLevel(state: CharacterState): number {
  return state.classes[0]?.levels ?? state.identity.level
}

function casterView(definition: ClassEngineDefinition, state: CharacterState) {
  const result = spellcastingView(asSubject(state, definition), definition)
  if (!result.ok || result.value.kind !== 'caster') return null
  return result.value
}

function knownIds(state: CharacterState): Set<string> {
  return new Set([
    ...(state.knownSpellIds ?? []),
    ...(state.magicalSecretsIds ?? []),
    ...(state.spellbookIds ?? []),
    ...(state.knownCantripIds ?? []),
  ])
}

function restrictedSchools(definition: ClassEngineDefinition, state: CharacterState): string[] | null {
  const spec = definition.spellcasting?.knownSchoolRestriction
  const overlay = definition.subclasses.find((row) => row.id === state.classes[0]?.subclassId)?.spellcasting
  const restriction = overlay?.knownSchoolRestriction ?? spec
  return restriction?.schools ?? null
}

function pickSpells(
  definition: ClassEngineDefinition,
  state: CharacterState,
  listId: string,
  need: number,
  kind: 'cantrip' | 'known' | 'book' | 'secret',
): string[] {
  const have = knownIds(state)
  const permitted = kind === 'cantrip' ? 0 : highestSlot(definition, state)
  const schools = kind === 'known' ? restrictedSchools(definition, state) : null
  const pool: LibrarySpell[] =
    kind === 'secret'
      ? allClassListSpells().filter((spell) => spell.level > 0 && isSpellOnAnyClassList(spell.id))
      : spellsOnList(listId)
  const candidates = pool.filter((spell) => {
    if (have.has(spell.id)) return false
    if (kind === 'cantrip') return spell.level === 0
    if (spell.level < 1 || spell.level > Math.max(1, permitted)) return false
    if (kind === 'secret' && isSpellOnList(listId, spell.id) && listId === 'bard') return false
    return true
  })
  const rank = (spells: LibrarySpell[]) =>
    [...spells].sort((a, b) => {
      const score = (spell: LibrarySpell) => (spell.level === permitted ? 1000 + spell.level : spell.level)
      return score(b) - score(a)
    })
  const take = (from: LibrarySpell[], count: number, already: LibrarySpell[]) => {
    const picked = [...already]
    for (const spell of from) {
      if (picked.length - already.length >= count || picked.length >= need) break
      if (picked.some((row) => row.id === spell.id)) continue
      picked.push(spell)
    }
    return picked
  }
  if (kind === 'book') {
    if (need >= 6) {
      let seeded: LibrarySpell[] = []
      if (permitted >= 1) seeded = take(candidates.filter((spell) => spell.level === 1), 1, seeded)
      if (permitted >= 2) seeded = take(candidates.filter((spell) => spell.level === 2), 1, seeded)
      if (permitted >= 3) seeded = take(candidates.filter((spell) => spell.level === 3), 2, seeded)
      return take(rank(candidates), need, seeded)
        .slice(0, need)
        .map((spell) => spell.id)
    }
    return rank(candidates)
      .slice(0, need)
      .map((spell) => spell.id)
  }
  if (schools) {
    const inSchool = rank(
      candidates.filter((spell) => schools.some((name) => name.toLowerCase() === spell.school.toLowerCase())),
    )
    const offSchool = rank(
      candidates.filter((spell) => !schools.some((name) => name.toLowerCase() === spell.school.toLowerCase())),
    )
    const restriction = definition.subclasses.find((row) => row.id === state.classes[0]?.subclassId)?.spellcasting
      ?.knownSchoolRestriction ?? definition.spellcasting?.knownSchoolRestriction
    const exceptions = restriction?.unrestrictedAtClassLevels.filter((lvl) => classLevel(state) >= lvl).length ?? 0
    const offAllowed = (restriction?.unrestrictedQuota ?? 0) + exceptions
    const alreadyOff = (state.knownSpellIds ?? []).reduce((count, id) => {
      const spell = pool.find((row) => row.id === id)
      if (!spell || spell.level === 0) return count
      return schools.some((name) => name.toLowerCase() === spell.school.toLowerCase()) ? count : count + 1
    }, 0)
    const inPicked = take(inSchool, need, [])
    const remaining = need - inPicked.length
    const offPicked = remaining > 0 ? take(offSchool, Math.max(0, offAllowed - alreadyOff), inPicked) : inPicked
    return offPicked.slice(0, need).map((spell) => spell.id)
  }
  return rank(candidates)
    .slice(0, need)
    .map((spell) => spell.id)
}

function highestSlot(definition: ClassEngineDefinition, state: CharacterState): number {
  const view = casterView(definition, state)
  if (!view) return 0
  if (view.pact) return view.pact.slotLevel
  const maxes = view.slotMaxes ?? []
  let highest = 0
  for (let i = 0; i < maxes.length; i += 1) {
    if ((maxes[i] ?? 0) > 0) highest = i + 1
  }
  return highest
}

function fillSpells(definition: ClassEngineDefinition, state: CharacterState): CharacterState {
  let next: CharacterState = {
    ...state,
    cantripSelectionOpen: true,
    knownSpellSelectionOpen: true,
    spellPreparationOpen: true,
  }
  for (let step = 0; step < 80; step += 1) {
    const view = casterView(definition, next)
    if (!view) return next
    const listId = view.listId
    if (view.cantrips === 'table' && view.cantripLimit > 0) {
      const ordinary = (next.knownCantripIds ?? []).filter((id) => !view.grantedCantripIds.includes(id)).length
      const missing = view.cantripLimit - ordinary
      if (missing > 0) {
        const ids = pickSpells(definition, next, listId, missing, 'cantrip')
        expect(ids.length, `${definition.id} missing cantrips`).toBe(missing)
        for (const id of ids) {
          const applied = applyPreparedCantrip(next, RULESET_2014_5E, id)
          expect(applied.result.ok, applied.result.ok ? '' : applied.result.reason).toBe(true)
          next = applied.state
        }
        continue
      }
    }
    if (view.collection.kind === 'spellbook') {
      const target = 6 + 2 * (Math.max(1, classLevel(next)) - 1)
      const have = (next.spellbookIds ?? []).length
      const missing = target - have
      if (missing > 0) {
        const ids = pickSpells(definition, next, listId, missing, 'book')
        expect(ids.length, `${definition.id} L${classLevel(next)} spellbook short`).toBe(missing)
        for (const id of ids) {
          const applied = applySpellbookSpell(next, RULESET_2014_5E, id)
          expect(applied.result.ok, applied.result.ok ? '' : applied.result.reason).toBe(true)
          next = applied.state
        }
        continue
      }
    }
    if (view.collection.kind === 'known' && view.ordinaryKnownLimit != null && view.ordinaryKnownLimit > 0) {
      const missing = view.ordinaryKnownLimit - view.ordinaryKnownCount
      if (missing > 0) {
        const ids = pickSpells(definition, next, listId, missing, 'known')
        expect(ids.length, `${definition.id} L${classLevel(next)} known short (${missing})`).toBe(missing)
        for (const id of ids) {
          const applied = applyKnownSpell(next, RULESET_2014_5E, id)
          expect(applied.result.ok, applied.result.ok ? '' : applied.result.reason).toBe(true)
          next = applied.state
        }
        continue
      }
    }
    if (view.magicalSecretsLimit > 0) {
      const missing = view.magicalSecretsLimit - view.magicalSecretsIds.length
      if (missing > 0) {
        const ids = pickSpells(definition, next, listId, missing, 'secret')
        expect(ids.length, `${definition.id} Magical Secrets short`).toBe(missing)
        for (const id of ids) {
          const applied = applyMagicalSecret(next, RULESET_2014_5E, id)
          expect(applied.result.ok, applied.result.ok ? '' : applied.result.reason).toBe(true)
          next = applied.state
        }
        continue
      }
    }
    return next
  }
  throw new Error(`${definition.id} did not finish spell deficits`)
}

function prepareLevel(definition: ClassEngineDefinition, state: CharacterState, subclassId: string): CharacterState {
  let next = state
  if (classLevel(next) >= definition.subclassLevel && next.classes[0]?.subclassId !== subclassId) {
    const chosen = selectSubclass(asSubject(next, definition), definition, subclassId)
    expect(chosen.ok, chosen.ok ? '' : chosen.errors.join('; ')).toBe(true)
    if (chosen.ok) next = chosen.state
  }
  next = fillSpells(definition, next)
  next = completeRequiredChoices(definition, next, subclassId)
  return fillSpells(definition, next)
}

function levelUpApply(definition: ClassEngineDefinition, state: CharacterState) {
  const preview = previewCharacterProgression(state, RULESET_2014_5E)
  expect(preview, `${definition.id} L${classLevel(state)} has no preview`).not.toBeNull()
  if (!preview) throw new Error('no preview')
  const nextLevel = preview.to
  const ghost = {
    ...state,
    identity: { ...state.identity, level: nextLevel },
    classes: state.classes.map((row, index) => (index === 0 ? { ...row, levels: nextLevel } : row)),
  }
  const listId = casterView(definition, ghost)?.listId ?? casterView(definition, state)?.listId ?? 'wizard'
  const cantripLearn =
    preview.additionalOrdinaryCantrips > 0
      ? pickSpells(definition, ghost, listId, 1, 'cantrip')[0]
      : undefined
  const knownLearn =
    preview.additionalOrdinaryKnown > 0
      ? pickSpells(definition, ghost, listId, preview.additionalOrdinaryKnown, 'known')
      : []
  const spellbookLearn =
    preview.additionalSpellbookSpells > 0
      ? pickSpells(definition, ghost, listId, preview.additionalSpellbookSpells, 'book')
      : []
  if (preview.additionalOrdinaryCantrips > 0) {
    expect(cantripLearn, `${definition.id} extra cantrip at ${nextLevel}`).toBeTruthy()
  }
  if (preview.additionalOrdinaryKnown > 0) {
    expect(knownLearn, `${definition.id} extra known at ${nextLevel}`).toHaveLength(preview.additionalOrdinaryKnown)
  }
  if (preview.additionalSpellbookSpells > 0) {
    expect(spellbookLearn, `${definition.id} extra book at ${nextLevel}`).toHaveLength(preview.additionalSpellbookSpells)
  }
  const asiAbility = preview.asi
    ? (['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).find((ability) => state.abilities[ability] < 18)
      ?? (['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).find((ability) => state.abilities[ability] <= 18)
    : undefined
  return {
    hpGained: preview.hpAverage,
    asiNotes: preview.asi ? 'ASI recorded' : '',
    ...(asiAbility ? { improvement: { kind: 'increase' as const, increases: { [asiAbility]: 2 } } } : {}),
    notes: `to ${nextLevel}`,
    date: '2026-12-19',
    ...(cantripLearn ? { cantripLearn } : {}),
    ...(knownLearn.length ? { knownLearn } : {}),
    ...(spellbookLearn.length ? { spellbookLearn } : {}),
  }
}

function walkToTwenty(definition: ClassEngineDefinition, subclassId: string): CharacterState {
  let state = prepareLevel(definition, sheetOf(definition, subclassId, 1), subclassId)
  const gate = canCompleteCreation(state, RULESET_2014_5E)
  expect(gate.ok, gate.ok ? '' : `L1 ${definition.id}/${subclassId}: ${gate.blocking.map((row) => row.prompt).join('; ')}`).toBe(
    true,
  )
  assertPhbSlots(definition, state)
  assertPhbKnown(definition, state)
  for (let to = 2; to <= 20; to += 1) {
    const apply = levelUpApply(definition, state)
    const applied = applyCharacterProgression(state, apply, RULESET_2014_5E)
    expect(applied.ok, applied.ok ? '' : `${definition.id}/${subclassId} → ${to}: ${applied.errors.join('; ')}`).toBe(
      true,
    )
    if (!applied.ok) return state
    state = prepareLevel(definition, applied.state, subclassId)
    expect(classLevel(state)).toBe(to)
    expect(pendingOf(definition, state).map((row) => row.featureId)).toEqual([])
    expect(canCompleteCreation(state, RULESET_2014_5E).ok, `${definition.id}/${subclassId} L${to} incomplete`).toBe(true)
    assertPhbSlots(definition, state)
    assertPhbKnown(definition, state)
  }
  return state
}

const PHB_KNOWN: Record<string, number[]> = {
  bard: [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22],
  ranger: [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11],
  sorcerer: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15],
  warlock: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
  'fighter-eldritch-knight': [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13],
  'rogue-arcane-trickster': [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13],
}

function phbCantripTable(classId: string, subclassId: string, level: number): number | null {
  const stepped = (base: number, at4: number, at10: number) => (level >= 10 ? at10 : level >= 4 ? at4 : base)
  if (classId === 'bard') return stepped(2, 3, 4)
  if (classId === 'cleric') return stepped(3, 4, 5)
  if (classId === 'druid') return stepped(2, 3, 4)
  if (classId === 'sorcerer') return stepped(4, 5, 6)
  if (classId === 'warlock') return stepped(2, 3, 4)
  if (classId === 'wizard') return stepped(3, 4, 5)
  if (subclassId === 'fighter-eldritch-knight') return level < 3 ? 0 : level >= 10 ? 3 : 2
  if (subclassId === 'rogue-arcane-trickster') return level < 3 ? 0 : level >= 10 ? 3 : 2
  return null
}

function assertPhbKnown(definition: ClassEngineDefinition, state: CharacterState) {
  const view = casterView(definition, state)
  const level = classLevel(state)
  const subclassId = state.classes[0]?.subclassId ?? ''
  const cantrips = phbCantripTable(definition.id, subclassId, level)
  if (cantrips != null && view) {
    expect(view.cantripLimit, `${definition.id} cantrips at ${level}`).toBe(cantrips)
    const ordinary = view.knownCantripIds.filter((id) => !view.grantedCantripIds.includes(id)).length
    expect(ordinary, `${definition.id} filled cantrips at ${level}`).toBe(cantrips)
  }
  if (view?.collection.kind === 'spellbook') {
    expect(view.replaceCantripOnLevelUp).toBe(false)
    expect((state.spellbookIds ?? []).length, `${definition.id} spellbook at ${level}`).toBe(6 + 2 * (level - 1))
  }
  if (!view || view.collection.kind !== 'known') return
  const table = PHB_KNOWN[definition.id] ?? PHB_KNOWN[subclassId]
  if (!table) return
  const expectedKnown = table[level - 1] ?? 0
  if (subclassId === 'bard-lore') {
    const extra = level >= 6 ? 2 : 0
    expect(view.magicalSecretsLimit, `Lore secrets at ${level}`).toBe(bardMagicalSecretsAt(level) + extra)
    expect(view.ordinaryKnownLimit, `Lore ordinary known at ${level}`).toBe(expectedKnown - bardMagicalSecretsAt(level))
  } else if (definition.id === 'bard') {
    expect(view.spellsKnownLimit, `Bard known at ${level}`).toBe(expectedKnown)
    expect(view.magicalSecretsLimit).toBe(bardMagicalSecretsAt(level))
  } else {
    expect(view.spellsKnownLimit, `${definition.id} known at ${level}`).toBe(expectedKnown)
  }
  if (view.ordinaryKnownLimit != null && view.ordinaryKnownLimit > 0) {
    expect(view.ordinaryKnownCount).toBe(view.ordinaryKnownLimit)
  }
}

function assertPhbSlots(definition: ClassEngineDefinition, state: CharacterState) {
  const view = casterView(definition, state)
  if (!view) {
    expect(['barbarian', 'fighter', 'monk', 'rogue']).toContain(definition.id)
    return
  }
  const level = classLevel(state)
  if (view.pact) {
    const expected = pactAt(level)
    expect(view.pact.slotLevel, `${definition.id} pact level ${level}`).toBe(expected.slotLevel)
    expect(view.pact.count, `${definition.id} pact count ${level}`).toBe(expected.count)
    expect(view.slotMaxes?.some((n) => n > 0) ?? false).toBe(false)
    return
  }
  const overlay = definition.subclasses.find((row) => row.id === state.classes[0]?.subclassId)?.spellcasting
  const spec = overlay ?? definition.spellcasting
  if (!spec || spec.slotProgression === 'none') return
  const table =
    spec.slotProgression === 'full'
      ? PHB_FULL_CASTER[level]
      : spec.slotProgression === 'half'
        ? PHB_HALF_CASTER[level]
        : spec.slotProgression === 'third'
          ? PHB_THIRD_CASTER[level]
          : null
  expect(table, `${definition.id} missing PHB table`).not.toBeNull()
  expect(padSlots(view.slotMaxes ?? []), `${definition.id} slots at ${level}`).toEqual(padSlots(table ?? []))
}

describe('2014 PHB slot tables match the printed books', () => {
  it('keeps the engine registry on the PHB full, half, third, and pact vectors', () => {
    for (let level = 1; level <= 20; level += 1) {
      expect(padSlots(ordinarySlotsAt('full-caster-2014', level) ?? []), `full ${level}`).toEqual(
        padSlots(PHB_FULL_CASTER[level] ?? []),
      )
      expect(padSlots(ordinarySlotsAt('half-caster-2014', level) ?? []), `half ${level}`).toEqual(
        padSlots(PHB_HALF_CASTER[level] ?? []),
      )
      expect(padSlots(ordinarySlotsAt('third-caster-2014', level) ?? []), `third ${level}`).toEqual(
        padSlots(PHB_THIRD_CASTER[level] ?? []),
      )
    }
  })
})

describe('2014 PHB class × subclass combinatorial walk', () => {
  it('covers all twelve classes and forty subclasses', () => {
    expect(COMBOS).toHaveLength(40)
    expect(new Set(COMBOS.map((row) => row.definition.id)).size).toBe(12)
  })

  it.each(COMBOS)('$label walks 1–20 on the live dispatcher', ({ definition, subclassId }) => {
    expect(engineReadiness(definition).ok).toBe(true)
    expect(definition.hitDie).toBe(PHB_HIT_DIE[definition.id])
    expect(definition.savingThrows).toEqual(PHB_SAVES[definition.id])
    expect(definition.subclassLevel).toBe(PHB_SUBCLASS_LEVEL[definition.id])
    expect(engineDefinitionFor(definition.id, RULESET_2024_5E)).toBeNull()
    expect(resolveClassAutomation(sheetOf(definition, subclassId, 1), RULESET_2024_5E).kind).toBe('none')

    const tooSoon = selectSubclass(asSubject(sheetOf(definition, subclassId, 1), definition), definition, subclassId)
    if (definition.subclassLevel > 1) expect(tooSoon.ok).toBe(false)

    const at20 = walkToTwenty(definition, subclassId)
    expect(at20.identity.level).toBe(20)
    expect(at20.classes).toHaveLength(1)
    expect(at20.classes[0]?.classId).toBe(definition.id)
    expect(at20.classes[0]?.subclassId).toBe(subclassId)
    expect(at20.hitDice.die).toBe(PHB_HIT_DIE[definition.id])
    expect(at20.hitDice.max).toBe(20)
    expect(at20.progression.history).toHaveLength(19)
    expect(definition.spellcasting?.replaceCantripOnLevelUp).not.toBe(true)
    expect(definition.subclasses.find((row) => row.id === subclassId)?.spellcasting?.replaceCantripOnLevelUp).not.toBe(
      true,
    )

    const ids = featuresOf(definition, at20).map((row) => row.id)
    for (const other of definition.subclasses) {
      if (other.id === subclassId) {
        expect(ids.some((id) => other.features.some((feature) => feature.id === id)), other.id).toBe(true)
      } else {
        for (const feature of other.features) {
          expect(ids, `${subclassId} leaked ${feature.id}`).not.toContain(feature.id)
        }
      }
    }

    assertPhbSlots(definition, at20)

    const resources = listCharacterResources(at20, RULESET_2014_5E)
    for (const resource of resources) {
      if (resource.unlimited || resource.remaining <= 0) continue
      const spent = spendCharacterResource(at20, RULESET_2014_5E, resource.id, resource.remaining)
      const afterSpend = listCharacterResources(spent, RULESET_2014_5E).find((row) => row.id === resource.id)
      expect(afterSpend?.remaining, `${definition.id} ${resource.id} spend`).toBe(0)
      if (resource.recharge.long !== 'none') {
        const recovered = applyCharacterRest(spent, 'long', RULESET_2014_5E)
        const after = listCharacterResources(recovered, RULESET_2014_5E).find((row) => row.id === resource.id)
        if (!after || after.unlimited) continue
        expect(after.used, `${definition.id} ${resource.id} after long rest`).toBe(0)
      } else {
        const restored = restoreCharacterResource(spent, RULESET_2014_5E, resource.id, resource.remaining)
        const after = listCharacterResources(restored, RULESET_2014_5E).find((row) => row.id === resource.id)
        expect(after?.remaining, `${definition.id} ${resource.id} manual restore`).toBe(resource.remaining)
      }
      if (resource.recharge.short !== 'none') {
        const recovered = applyCharacterRest(spent, 'short', RULESET_2014_5E)
        const after = listCharacterResources(recovered, RULESET_2014_5E).find((row) => row.id === resource.id)
        if (after && !after.unlimited && resource.recharge.short === 'all') {
          expect(after.used, `${definition.id} ${resource.id} after short rest`).toBe(0)
        }
      }
    }

    const backup = toBackup(at20, '2026-12-19T14:00:00.000Z', RULESET_2014_5E)
    expect(backup.version).toBe(DATA_VERSION)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.classes[0]?.classId).toBe(definition.id)
    expect(parsed?.classes[0]?.subclassId).toBe(subclassId)
    expect(parsed?.identity.level).toBe(20)
  })
})

describe('2014 PHB cross-class isolation and live-nine regressions', () => {
  it('rejects a subclass from another class', () => {
    const fighter = productionClassDefinitions(RULESET_2014_5E).find((row) => row.id === 'fighter')!
    const stolen = selectSubclass(asSubject(sheetOf(fighter, null, 3), fighter), fighter, 'cleric-light')
    expect(stolen.ok).toBe(false)
  })

  it('keeps Magical Secrets at 10/14/18, Moon CR off the Land table, and Diamond Soul at 14', () => {
    expect(bardMagicalSecretsAt(17)).toBe(4)
    expect(bardMagicalSecretsAt(18)).toBe(6)
    expect(bardMagicalSecretsAt(20)).toBe(6)
    expect(wildShapeLimitsAt(6)).toEqual({ cr: '1/2', swimming: true, flying: false })
    expect(moonWildShapeCrAt(6)).toBe('2')
    const monk = productionClassDefinitions(RULESET_2014_5E).find((row) => row.id === 'monk')!
    const fourteen = prepareLevel(monk, sheetOf(monk, 'monk-open-hand', 14), 'monk-open-hand')
    for (const ability of ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const) {
      expect(characterSavingThrowProficient(fourteen, RULESET_2014_5E, ability)).toBe(true)
    }
  })

  it('does not rewrite Adrik Light Cleric ticks, domain, or DATA_VERSION', () => {
    const adrik = createDefaultAdrik()
    expect(adrik.version).toBe(3)
    expect(adrik.classes[0]?.classId).toBe('cleric')
    expect(adrik.classes[0]?.subclassId).toBe('cleric-light')
    expect(adrik.savingThrowProficiency).toEqual({
      str: false,
      dex: false,
      con: false,
      int: false,
      wis: true,
      cha: true,
    })
    expect(characterSavingThrowProficient(adrik, RULESET_2014_5E, 'wis')).toBe(true)
    expect(characterSavingThrowProficient(adrik, RULESET_2014_5E, 'str')).toBe(false)
    expect(resolveClassAutomation(adrik, RULESET_2014_5E).kind).toBe('engine')
    const ids = featuresOf(
      productionClassDefinitions(RULESET_2014_5E).find((row) => row.id === 'cleric')!,
      adrik,
    ).map((row) => row.id)
    expect(ids).toContain('cleric-light-warding-flare')
    expect(ids).not.toContain('cleric-life-disciple')
  })

  it('does not leak class resources across the twelve chassis', () => {
    const barbarian = productionClassDefinitions(RULESET_2014_5E).find((row) => row.id === 'barbarian')!
    const wizard = productionClassDefinitions(RULESET_2014_5E).find((row) => row.id === 'wizard')!
    const rage = listClassResources(asSubject(sheetOf(barbarian, 'barbarian-berserker', 1), barbarian), barbarian)
    const ward = listClassResources(asSubject(sheetOf(wizard, 'wizard-evocation', 2), wizard), wizard)
    expect(rage.ok && rage.value.some((row) => row.id === 'rage')).toBe(true)
    expect(ward.ok && ward.value.some((row) => row.id === 'rage')).toBe(false)
    expect(rage.ok && rage.value.some((row) => row.id === 'wizard-arcane-ward')).toBe(false)
  })
})

describe('2014 PHB jump-to-level and school-restriction matrix', () => {
  const KEY_LEVELS = [1, 2, 3, 5, 6, 10, 11, 14, 17, 18, 20] as const

  it.each(COMBOS)('$label matches PHB slots when opened at key levels', ({ definition, subclassId }) => {
    for (const level of KEY_LEVELS) {
      const state = prepareLevel(definition, sheetOf(definition, subclassId, level), subclassId)
      expect(classLevel(state)).toBe(level)
      expect(state.classes[0]?.subclassId).toBe(level >= definition.subclassLevel ? subclassId : null)
      assertPhbSlots(definition, state)
      assertPhbKnown(definition, state)
      expect(pendingOf(definition, state)).toEqual([])
      expect(canCompleteCreation(state, RULESET_2014_5E).ok, `${definition.id}/${subclassId} L${level}`).toBe(true)
      expect(resolveClassAutomation(state, RULESET_2024_5E).kind).toBe('none')
    }
  })

  it('keeps Eldritch Knight and Arcane Trickster on the 2014 any-school quota', () => {
    const fighter = productionClassDefinitions(RULESET_2014_5E).find((row) => row.id === 'fighter')!
    const rogue = productionClassDefinitions(RULESET_2014_5E).find((row) => row.id === 'rogue')!
    const ek = prepareLevel(fighter, sheetOf(fighter, 'fighter-eldritch-knight', 3), 'fighter-eldritch-knight')
    const at = prepareLevel(rogue, sheetOf(rogue, 'rogue-arcane-trickster', 3), 'rogue-arcane-trickster')
    const ekView = casterView(fighter, ek)!
    const atView = casterView(rogue, at)!
    expect(ekView.ordinaryKnownCount).toBe(3)
    expect(atView.ordinaryKnownCount).toBe(3)
    expect(atView.grantedCantripIds).toContain('mage-hand')
    const overflow = applyKnownSpell(ek, RULESET_2014_5E, 'charm-person')
    expect(overflow.result.ok).toBe(false)
    const atOverflow = applyKnownSpell(at, RULESET_2014_5E, 'burning-hands')
    expect(atOverflow.result.ok).toBe(false)
  })

  it('does not grant 2014 Clerics cantrip replacement, and Paladin/Ranger have no slots at 1st', () => {
    const cleric = productionClassDefinitions(RULESET_2014_5E).find((row) => row.id === 'cleric')!
    const paladin = productionClassDefinitions(RULESET_2014_5E).find((row) => row.id === 'paladin')!
    const ranger = productionClassDefinitions(RULESET_2014_5E).find((row) => row.id === 'ranger')!
    const fighter = productionClassDefinitions(RULESET_2014_5E).find((row) => row.id === 'fighter')!
    expect(cleric.spellcasting?.replaceCantripOnLevelUp).toBe(false)
    const pal = prepareLevel(paladin, sheetOf(paladin, 'paladin-devotion', 1), 'paladin-devotion')
    const rng = prepareLevel(ranger, sheetOf(ranger, 'ranger-hunter', 1), 'ranger-hunter')
    const champ = prepareLevel(fighter, sheetOf(fighter, 'fighter-champion', 3), 'fighter-champion')
    expect(casterView(paladin, pal)?.slotMaxes?.some((n) => n > 0) ?? false).toBe(false)
    expect(casterView(ranger, rng)?.slotMaxes?.some((n) => n > 0) ?? false).toBe(false)
    expect(casterView(fighter, champ)).toBeNull()
  })
})
