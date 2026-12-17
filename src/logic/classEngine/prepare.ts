import {
  isCustomSpellId,
  isSpellOnAnyClassList,
  isSpellOnList,
  resolveSpell,
} from '../../data/spellLibrary.ts'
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

function knownIds(state: CharacterState): string[] {
  return [...(state.knownSpellIds ?? [])]
}

function secretIds(state: CharacterState): string[] {
  return [...(state.magicalSecretsIds ?? [])]
}

function alreadyKnows(state: CharacterState, spellId: string): boolean {
  return knownIds(state).includes(spellId) || secretIds(state).includes(spellId)
}

/**
 * Toggle an ordinary known spell on the class list. Magical Secrets and
 * always-prepared grants cannot be toggled here.
 */
export function selectKnownSpell(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  spellId: string,
): EnginePrepareResult {
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
  if (view.collection.kind !== 'known' || view.ordinaryKnownLimit == null) {
    return { ok: false, errors: ['This class does not learn a known-spell list.'] }
  }
  const state = subject.state
  const spell = resolveSpell(state, spellId)
  if (!spell) return { ok: false, errors: ['That spell is not in the library.'] }
  if (spell.level === 0) {
    return { ok: false, errors: ['Cantrips are chosen separately and do not use the known-spell list.'] }
  }
  if (view.magicalSecretsIds.includes(spellId)) {
    return { ok: false, errors: ['Magical Secrets spells are chosen separately.'] }
  }
  if (!isCustomSpellId(state, spellId) && !isSpellOnList(view.listId, spellId)) {
    return {
      ok: false,
      errors: [`That spell is not on the ${view.listId} list and cannot be learned as an ordinary known spell.`],
    }
  }

  const current = view.ordinaryKnownIds
  if (current.includes(spellId)) {
    if (view.replaceKnownSpellOnLevelUp && state.knownSpellSelectionOpen === false) {
      return {
        ok: false,
        errors: ['Known spells can only be replaced when you gain a class level.'],
      }
    }
    return {
      ok: true,
      state: { ...state, knownSpellIds: knownIds(state).filter((id) => id !== spellId) },
    }
  }

  const permitted = highestPermittedSpellLevel(view.slotMaxes)
  if (spell.level > permitted) {
    return {
      ok: false,
      errors: [
        permitted === 0
          ? 'This character has no spell slots, so no spells can be learned.'
          : `Only spells of ${permitted}${permitted === 1 ? 'st' : permitted === 2 ? 'nd' : permitted === 3 ? 'rd' : 'th'} level or lower can be learned (the highest slot this character has).`,
      ],
    }
  }
  if (alreadyKnows(state, spellId)) {
    return { ok: false, errors: ['You already know that spell.'] }
  }
  if (current.length >= view.ordinaryKnownLimit) {
    return {
      ok: false,
      errors: [
        `This character knows ${view.ordinaryKnownLimit} ${view.listId} spells. Unlearn one first, or wait until a class level grants another.`,
      ],
    }
  }

  const nextIds = knownIds(state)
  if (!nextIds.includes(spellId)) nextIds.push(spellId)
  return { ok: true, state: { ...state, knownSpellIds: nextIds } }
}

/**
 * One-for-one ordinary known-spell swap when gaining a class level.
 * Magical Secrets cannot be the removed id. The replacement must be on the class list.
 */
export function replaceKnownSpell(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  removeId: string,
  addId: string,
): EnginePrepareResult {
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
  if (!view.replaceKnownSpellOnLevelUp) {
    return { ok: false, errors: ['This class cannot replace a known spell when gaining a level.'] }
  }
  if (removeId === addId) {
    return { ok: false, errors: ['Choose a different spell to learn.'] }
  }
  const state = subject.state
  const removeSpell = resolveSpell(state, removeId)
  const addSpell = resolveSpell(state, addId)
  if (!removeSpell || removeSpell.level === 0 || !addSpell || addSpell.level === 0) {
    return { ok: false, errors: ['Both choices must be 1st-level or higher spells.'] }
  }
  if (!isCustomSpellId(state, addId) && !isSpellOnList(view.listId, addId)) {
    return { ok: false, errors: [`That spell is not on the ${view.listId} list.`] }
  }
  if (view.magicalSecretsIds.includes(removeId)) {
    return { ok: false, errors: ['A Magical Secrets spell cannot be replaced this way.'] }
  }
  if (view.magicalSecretsIds.includes(addId) || alreadyKnows(state, addId)) {
    return { ok: false, errors: ['You already know that spell.'] }
  }
  const known = knownIds(state)
  if (!known.includes(removeId)) {
    return { ok: false, errors: ['You can only replace a spell you already know.'] }
  }
  const permitted = highestPermittedSpellLevel(view.slotMaxes)
  if (addSpell.level > permitted) {
    return {
      ok: false,
      errors: ['The replacement must be of a level for which you have spell slots.'],
    }
  }
  return {
    ok: true,
    state: {
      ...state,
      knownSpellIds: known.map((id) => (id === removeId ? addId : id)),
    },
  }
}

/** Add one ordinary known spell when the class table grants a new slot. */
export function learnKnownSpell(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  spellId: string,
): EnginePrepareResult {
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
  if (view.collection.kind !== 'known' || view.ordinaryKnownLimit == null) {
    return { ok: false, errors: ['This class does not learn a known-spell list.'] }
  }
  const state = subject.state
  const spell = resolveSpell(state, spellId)
  if (!spell || spell.level === 0) {
    return { ok: false, errors: ['Only 1st-level or higher spells can be chosen here.'] }
  }
  if (!isCustomSpellId(state, spellId) && !isSpellOnList(view.listId, spellId)) {
    return { ok: false, errors: [`That spell is not on the ${view.listId} list.`] }
  }
  if (alreadyKnows(state, spellId)) {
    return { ok: false, errors: ['You already know that spell.'] }
  }
  const permitted = highestPermittedSpellLevel(view.slotMaxes)
  if (spell.level > permitted) {
    return {
      ok: false,
      errors: ['That spell is higher than the slots this character has.'],
    }
  }
  if (view.ordinaryKnownIds.length >= view.ordinaryKnownLimit) {
    return {
      ok: false,
      errors: [
        `A level ${state.identity.level} ${state.identity.className || 'character'} knows ${view.ordinaryKnownLimit} ${view.listId} spells.`,
      ],
    }
  }
  return { ok: true, state: { ...state, knownSpellIds: [...knownIds(state), spellId] } }
}

/**
 * Learn or drop a Magical Secrets spell. Valid selections come from any class
 * list (or custom), at cantrip level or a level this character has slots for.
 */
export function selectMagicalSecret(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  spellId: string,
): EnginePrepareResult {
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
  if (view.magicalSecretsLimit <= 0) {
    return { ok: false, errors: ['This character has no Magical Secrets yet.'] }
  }
  const state = subject.state
  const spell = resolveSpell(state, spellId)
  if (!spell) return { ok: false, errors: ['That spell is not in the library.'] }
  const current = secretIds(state)
  if (current.includes(spellId)) {
    if (state.knownSpellSelectionOpen === false) {
      return {
        ok: false,
        errors: ['Magical Secrets can only be dropped when the known-spell window is open, or replaced when you gain a class level.'],
      }
    }
    return {
      ok: true,
      state: { ...state, magicalSecretsIds: current.filter((id) => id !== spellId) },
    }
  }
  if (!isCustomSpellId(state, spellId) && !isSpellOnAnyClassList(spellId) && !isSpellOnList(view.listId, spellId)) {
    return {
      ok: false,
      errors: ['Magical Secrets must be chosen from a class spell list (or a custom spell).'],
    }
  }
  if (view.ordinaryKnownIds.includes(spellId)) {
    return { ok: false, errors: ['That spell is already among your ordinary known spells.'] }
  }
  const permitted = highestPermittedSpellLevel(view.slotMaxes)
  if (spell.level > 0 && spell.level > permitted) {
    return {
      ok: false,
      errors: ['A Magical Secrets spell must be a cantrip or of a level you can cast.'],
    }
  }
  if (current.length >= view.magicalSecretsLimit) {
    return {
      ok: false,
      errors: [`You can know ${view.magicalSecretsLimit} Magical Secrets spells. Unlearn one first.`],
    }
  }
  return { ok: true, state: { ...state, magicalSecretsIds: [...current, spellId] } }
}
