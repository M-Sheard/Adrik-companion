import { isCustomSpellId, isSpellOnList, resolveSpell } from '../../data/spellLibrary.ts'
import type { CharacterState } from '../../types.ts'
import { classLevelNumber, engineReadiness } from './definition.ts'
import { matchEngineSubject } from './context.ts'
import { spellcastingViewUnchecked } from './spellcasting.ts'
import type { ClassEngineDefinition, EngineSubject, SpellcastingViewCaster } from './types.ts'

export type EnginePrepareResult =
  | { ok: true; state: CharacterState }
  | { ok: false; errors: string[] }

function casterView(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
): { ok: true; view: SpellcastingViewCaster } | { ok: false; errors: string[] } {
  const match = matchEngineSubject(subject, definition)
  if (!match.ok) return match
  const ready = engineReadiness(definition)
  if (!ready.ok) return ready
  const view = spellcastingViewUnchecked(subject, definition, classLevelNumber(subject.state))
  if (view.kind !== 'caster') {
    return { ok: false, errors: ['This class has no spellcasting preparation workflow.'] }
  }
  return { ok: true, view }
}

export function highestPermittedSpellLevel(slotMaxes: number[] | null): number {
  if (!slotMaxes) return 0
  let highest = 0
  for (let index = 0; index < slotMaxes.length; index += 1) {
    if ((slotMaxes[index] ?? 0) > 0) highest = index + 1
  }
  return highest
}

/**
 * Toggle an ordinary prepared spell. Always-prepared grants cannot be toggled.
 * 2014 Cleric policy is a full-list replace after a long rest: when
 * `spellPreparationOpen` is false, ordinary prepared ids cannot change.
 */
export function selectPrepared(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  spellId: string,
): EnginePrepareResult {
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
  const state = subject.state
  const spell = resolveSpell(state, spellId)
  if (!spell) return { ok: false, errors: ['That spell is not in the library.'] }
  if (spell.level === 0) {
    return { ok: false, errors: ['Cantrips are chosen separately and do not use preparation slots.'] }
  }
  if (!isCustomSpellId(state, spellId) && !isSpellOnList(view.listId, spellId)) {
    return {
      ok: false,
      errors: [`That spell is not on the ${view.listId} list and cannot be prepared as an ordinary spell.`],
    }
  }
  if (view.alwaysPreparedIds.includes(spellId)) {
    return { ok: false, errors: ['Always-prepared class or domain spells cannot be unprepared.'] }
  }
  if (view.preparedLimit == null) {
    return { ok: false, errors: ['This class has no preparation workflow.'] }
  }
  const change = view.preparationChange
  if (
    change.kind === 'replace' &&
    change.trigger === 'long-rest' &&
    change.quantity === 'all' &&
    state.spellPreparationOpen === false
  ) {
    return {
      ok: false,
      errors: ['Prepared spells can only be changed after a long rest.'],
    }
  }

  const current = view.ordinaryPreparedIds
  if (current.includes(spellId)) {
    return {
      ok: true,
      state: {
        ...state,
        preparedSpellIds: (state.preparedSpellIds ?? []).filter((id) => id !== spellId),
      },
    }
  }

  const permitted = highestPermittedSpellLevel(view.slotMaxes)
  if (spell.level > permitted) {
    return {
      ok: false,
      errors: [
        permitted === 0
          ? 'This character has no spell slots, so no spells can be prepared.'
          : `Only spells of ${permitted}${permitted === 1 ? 'st' : permitted === 2 ? 'nd' : permitted === 3 ? 'rd' : 'th'} level or lower can be prepared (the highest slot this character has).`,
      ],
    }
  }
  if (current.length >= view.preparedLimit) {
    return {
      ok: false,
      errors: [
        `This character can prepare ${view.preparedLimit} spells (class level + spellcasting modifier). Deselect one first. Always-prepared spells do not count.`,
      ],
    }
  }

  const nextIds = [...(state.preparedSpellIds ?? [])]
  if (!nextIds.includes(spellId)) nextIds.push(spellId)
  return { ok: true, state: { ...state, preparedSpellIds: nextIds } }
}

/**
 * Toggle an ordinary known cantrip. Granted bonus cantrips do not use the
 * class cantrip table and cannot be unlearned here.
 */
export function selectCantrip(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  spellId: string,
): EnginePrepareResult {
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
  const state = subject.state
  const spell = resolveSpell(state, spellId)
  if (!spell || spell.level !== 0) {
    return { ok: false, errors: ['Only cantrips can be chosen here.'] }
  }
  if (!isCustomSpellId(state, spellId) && !isSpellOnList(view.listId, spellId) && !view.grantedCantripIds.includes(spellId)) {
    return { ok: false, errors: [`That cantrip is not on the ${view.listId} list.`] }
  }

  const known = [...(state.knownCantripIds ?? [])]
  const granted = view.grantedCantripIds.includes(spellId)
  if (granted) {
    if (known.includes(spellId)) {
      return {
        ok: false,
        errors: ['This cantrip is granted by a class or domain feature and does not use a cantrip slot.'],
      }
    }
    return { ok: true, state: { ...state, knownCantripIds: [...known, spellId] } }
  }

  if (known.includes(spellId)) {
    if (view.replaceCantripOnLevelUp && state.cantripSelectionOpen === false) {
      return {
        ok: false,
        errors: ['Ordinary cantrips can only be replaced when you gain a class level.'],
      }
    }
    return {
      ok: true,
      state: { ...state, knownCantripIds: known.filter((id) => id !== spellId) },
    }
  }

  if (view.cantripProgression.kind === 'unsupported') {
    return {
      ok: false,
      errors: [
        `Cantrip progression is not available for this ${state.identity.className || 'character'} (${subject.ruleset}). Cantrips cannot be added.`,
      ],
    }
  }

  if (view.replaceCantripOnLevelUp && state.cantripSelectionOpen === false) {
    return {
      ok: false,
        errors: ['Ordinary cantrips can only be replaced when you gain a class level.'],
    }
  }

  const ordinary = known.filter((id) => !view.grantedCantripIds.includes(id)).length
  if (ordinary >= view.cantripLimit) {
    return {
      ok: false,
      errors: [
        `A level ${state.identity.level} ${state.identity.className || 'character'} knows ${view.cantripLimit} cantrips. Deselect one to choose another. Granted bonus cantrips do not count.`,
      ],
    }
  }

  return { ok: true, state: { ...state, knownCantripIds: [...known, spellId] } }
}

/**
 * One-for-one ordinary cantrip swap when gaining a class level.
 * Granted bonus cantrips cannot be the removed id.
 */
export function replaceKnownCantrip(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  removeId: string,
  addId: string,
): EnginePrepareResult {
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
  if (!view.replaceCantripOnLevelUp) {
    return { ok: false, errors: ['This class cannot replace a cantrip when gaining a level.'] }
  }
  if (removeId === addId) {
    return { ok: false, errors: ['Choose a different cantrip to learn.'] }
  }
  const state = subject.state
  const removeSpell = resolveSpell(state, removeId)
  const addSpell = resolveSpell(state, addId)
  if (!removeSpell || removeSpell.level !== 0 || !addSpell || addSpell.level !== 0) {
    return { ok: false, errors: ['Both choices must be cantrips.'] }
  }
  if (!isCustomSpellId(state, addId) && !isSpellOnList(view.listId, addId)) {
    return { ok: false, errors: [`That cantrip is not on the ${view.listId} list.`] }
  }
  if (view.grantedCantripIds.includes(removeId)) {
    return {
      ok: false,
      errors: ['A granted bonus cantrip cannot be replaced.'],
    }
  }
  if (view.grantedCantripIds.includes(addId)) {
    return {
      ok: false,
      errors: ['That cantrip is already granted by a class or domain feature.'],
    }
  }
  const known = [...(state.knownCantripIds ?? [])]
  if (!known.includes(removeId)) {
    return { ok: false, errors: ['You can only replace a cantrip you already know.'] }
  }
  if (known.includes(addId)) {
    return { ok: false, errors: ['You already know that cantrip.'] }
  }
  return {
    ok: true,
    state: {
      ...state,
      knownCantripIds: known.map((id) => (id === removeId ? addId : id)),
    },
  }
}

/**
 * Add one ordinary known cantrip when the class table grants a new slot.
 * Granted bonus cantrips cannot be chosen here and do not use the cap.
 */
export function learnKnownCantrip(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  spellId: string,
): EnginePrepareResult {
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
  if (!view.replaceCantripOnLevelUp) {
    return { ok: false, errors: ['This class cannot learn an additional cantrip when gaining a level.'] }
  }
  const state = subject.state
  const spell = resolveSpell(state, spellId)
  if (!spell || spell.level !== 0) {
    return { ok: false, errors: ['Only cantrips can be chosen here.'] }
  }
  if (!isCustomSpellId(state, spellId) && !isSpellOnList(view.listId, spellId)) {
    return { ok: false, errors: [`That cantrip is not on the ${view.listId} list.`] }
  }
  if (view.grantedCantripIds.includes(spellId)) {
    return {
      ok: false,
      errors: ['That cantrip is already granted by a class or domain feature.'],
    }
  }
  if (view.cantripProgression.kind === 'unsupported') {
    return {
      ok: false,
      errors: [
        `Cantrip progression is not available for this ${state.identity.className || 'character'} (${subject.ruleset}). Cantrips cannot be added.`,
      ],
    }
  }
  const known = [...(state.knownCantripIds ?? [])]
  if (known.includes(spellId)) {
    return { ok: false, errors: ['You already know that cantrip.'] }
  }
  const ordinary = known.filter((id) => !view.grantedCantripIds.includes(id)).length
  if (ordinary >= view.cantripLimit) {
    return {
      ok: false,
      errors: [
        `A level ${state.identity.level} ${state.identity.className || 'character'} knows ${view.cantripLimit} cantrips. Granted bonus cantrips do not count.`,
      ],
    }
  }
  return { ok: true, state: { ...state, knownCantripIds: [...known, spellId] } }
}
