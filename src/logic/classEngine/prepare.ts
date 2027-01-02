import {
  canonicalSpellId,
  canonicalSpellIds,
  isCustomSpellId,
  isSpellOnAnyClassList,
  isSpellOnList,
  resolveSpell,
  spellIdListIncludes,
} from '../../data/spellLibrary.ts'
import type { CharacterState } from '../../types.ts'
import { classLevelNumber, engineReadiness } from './definition.ts'
import { matchEngineSubject } from './context.ts'
import { effectiveSpellcasting, spellcastingViewUnchecked } from './spellcasting.ts'
import type { ClassEngineDefinition, EngineSubject, SpellcastingViewCaster } from './types.ts'
import { signatureSpellIds, spellMasteryIds } from './wizardCasting.ts'

export type EnginePrepareResult =
  | { ok: true; state: CharacterState }
  | { ok: false; errors: string[] }

function canonicalSubject(subject: EngineSubject): EngineSubject {
  const state = subject.state
  return {
    ...subject,
    state: {
      ...state,
      preparedSpellIds: canonicalSpellIds(state.preparedSpellIds),
      knownCantripIds: canonicalSpellIds(state.knownCantripIds),
      ...(state.knownSpellIds ? { knownSpellIds: canonicalSpellIds(state.knownSpellIds) } : {}),
      ...(state.magicalSecretsIds ? { magicalSecretsIds: canonicalSpellIds(state.magicalSecretsIds) } : {}),
      ...(state.wizardFoundSpellIds ? { wizardFoundSpellIds: canonicalSpellIds(state.wizardFoundSpellIds) } : {}),
      ...(state.spellbookIds ? { spellbookIds: canonicalSpellIds(state.spellbookIds) } : {}),
      ...(state.bookOfAncientSecretsIds ? { bookOfAncientSecretsIds: canonicalSpellIds(state.bookOfAncientSecretsIds) } : {}),
    },
  }
}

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

/** Highest spell level this caster can currently access. Pact Magic uses the pact slot level, not ordinary slot rows. */
export function permittedSpellLevelForCaster(view: SpellcastingViewCaster): number {
  if (view.pact) return view.pact.slotLevel
  return highestPermittedSpellLevel(view.slotMaxes)
}

function permittedSpellLevel(view: SpellcastingViewCaster): number {
  return permittedSpellLevelForCaster(view)
}

function spellAboveCasterLevel(spellLevel: number, permitted: number): boolean {
  return spellLevel > permitted
}

function inaccessibleSpellError(permitted: number, action: string): string {
  if (permitted === 0) return `This character has no spell slots, so no spells can be ${action}.`
  const suffix = permitted === 1 ? 'st' : permitted === 2 ? 'nd' : permitted === 3 ? 'rd' : 'th'
  return `Only spells of ${permitted}${suffix} level or lower can be ${action} (the highest slot this character has).`
}

function spellOnCasterList(view: SpellcastingViewCaster, state: CharacterState, spellId: string): boolean {
  if (isCustomSpellId(state, spellId)) return true
  if (isSpellOnList(view.listId, spellId)) return true
  return spellIdListIncludes(view.extraListSpellIds, spellId)
}

function schoolIsRestricted(
  restriction: NonNullable<NonNullable<ClassEngineDefinition['spellcasting']>['knownSchoolRestriction']>,
  school: string,
): boolean {
  const schoolName = school.trim().toLowerCase()
  return restriction.schools.some((allowed) => allowed.toLowerCase() === schoolName)
}

function unrestrictedKnownAllowance(
  restriction: NonNullable<NonNullable<ClassEngineDefinition['spellcasting']>['knownSchoolRestriction']>,
  classLevel: number,
): number {
  const quota = restriction.unrestrictedQuota ?? 0
  const exceptions = restriction.unrestrictedAtClassLevels.filter((level) => classLevel >= level).length
  return quota + exceptions
}

function offSchoolKnownCount(
  state: CharacterState,
  restriction: NonNullable<NonNullable<ClassEngineDefinition['spellcasting']>['knownSchoolRestriction']>,
  exceptId?: string,
): number {
  let count = 0
  for (const id of state.knownSpellIds ?? []) {
    if (id === exceptId) continue
    const spell = resolveSpell(state, id)
    if (!spell || spell.level === 0) continue
    if (!schoolIsRestricted(restriction, spell.school)) count += 1
  }
  return count
}

function knownSchoolRestrictionError(
  state: CharacterState,
  definition: ClassEngineDefinition,
  school: string,
  replacingId?: string,
): string | null {
  const restriction = effectiveSpellcasting(state, definition)?.knownSchoolRestriction
  if (!restriction) return null
  if (schoolIsRestricted(restriction, school)) return null
  const allow = unrestrictedKnownAllowance(restriction, classLevelNumber(state))
  const off = offSchoolKnownCount(state, restriction, replacingId)
  if (off < allow) return null
  return `At most ${allow} known spell${allow === 1 ? '' : 's'} may come from outside ${restriction.schools.join(' or ')} (the 3rd-level any-school pick plus exceptions at ${restriction.unrestrictedAtClassLevels.join(', ')}).`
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
  subject = canonicalSubject(subject)
  spellId = canonicalSpellId(spellId)
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
  const state = subject.state
  const spell = resolveSpell(state, spellId)
  if (!spell) return { ok: false, errors: ['That spell is not in the library.'] }
  if (spell.level === 0) {
    return { ok: false, errors: ['Cantrips are chosen separately and do not use preparation slots.'] }
  }
  const alreadyPrepared = view.ordinaryPreparedIds.includes(spellId)
  if (view.collection.kind === 'spellbook') {
    if (!(state.spellbookIds ?? []).includes(spellId)) {
      return {
        ok: false,
        errors: ['Wizards prepare ordinary spells from the spellbook, not from the class list at large.'],
      }
    }
  } else if (!alreadyPrepared && !isCustomSpellId(state, spellId) && !isSpellOnList(view.listId, spellId)) {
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

  const permitted = permittedSpellLevel(view)
  if (spellAboveCasterLevel(spell.level, permitted)) {
    return { ok: false, errors: [inaccessibleSpellError(permitted, 'prepared')] }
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
  subject = canonicalSubject(subject)
  spellId = canonicalSpellId(spellId)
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
    if (state.cantripSelectionOpen === false) {
      return {
        ok: false,
        errors: [
          view.replaceCantripOnLevelUp
            ? 'Ordinary cantrips can only be replaced when you gain a class level.'
            : 'This class does not replace cantrips when gaining a level. Ordinary cantrips can only be chosen while the cantrip window is open.',
        ],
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

  if (state.cantripSelectionOpen === false) {
    return {
      ok: false,
      errors: [
        view.replaceCantripOnLevelUp
          ? 'Ordinary cantrips can only be replaced when you gain a class level.'
          : 'This class does not replace cantrips when gaining a level. Ordinary cantrips can only be chosen while the cantrip window is open.',
      ],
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
  subject = canonicalSubject(subject)
  removeId = canonicalSpellId(removeId)
  addId = canonicalSpellId(addId)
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
  subject = canonicalSubject(subject)
  spellId = canonicalSpellId(spellId)
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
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
  subject = canonicalSubject(subject)
  spellId = canonicalSpellId(spellId)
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
  if (!spellOnCasterList(view, state, spellId)) {
    return {
      ok: false,
      errors: [`That spell is not on the ${view.listId} list and cannot be learned as an ordinary known spell.`],
    }
  }
  const schoolError = knownSchoolRestrictionError(state, definition, spell.school)
  if (schoolError) return { ok: false, errors: [schoolError] }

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

  const permitted = permittedSpellLevel(view)
  if (spellAboveCasterLevel(spell.level, permitted)) {
    return { ok: false, errors: [inaccessibleSpellError(permitted, 'learned')] }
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
  subject = canonicalSubject(subject)
  removeId = canonicalSpellId(removeId)
  addId = canonicalSpellId(addId)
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
  if (!spellOnCasterList(view, state, addId)) {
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
  const permitted = permittedSpellLevel(view)
  if (addSpell.level > permitted) {
    return {
      ok: false,
      errors: ['The replacement must be of a level for which you have spell slots.'],
    }
  }
  const schoolError = knownSchoolRestrictionError(state, definition, addSpell.school, removeId)
  if (schoolError) return { ok: false, errors: [schoolError] }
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
  subject = canonicalSubject(subject)
  spellId = canonicalSpellId(spellId)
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
  if (!spellOnCasterList(view, state, spellId)) {
    return { ok: false, errors: [`That spell is not on the ${view.listId} list.`] }
  }
  if (alreadyKnows(state, spellId)) {
    return { ok: false, errors: ['You already know that spell.'] }
  }
  const schoolError = knownSchoolRestrictionError(state, definition, spell.school)
  if (schoolError) return { ok: false, errors: [schoolError] }
  const permitted = permittedSpellLevel(view)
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
  subject = canonicalSubject(subject)
  spellId = canonicalSpellId(spellId)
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
  const permitted = permittedSpellLevel(view)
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

export function wizardSpellbookTargetAt(classLevel: number): number {
  const level = Math.max(1, Math.min(20, Math.floor(classLevel) || 1))
  return 6 + 2 * (level - 1)
}

export function findWizardSpell(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  spellId: string,
): EnginePrepareResult {
  subject = canonicalSubject(subject)
  spellId = canonicalSpellId(spellId)
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
  if (view.collection.kind !== 'spellbook') {
    return { ok: false, errors: ['Only Wizards keep a found-then-inscribe list.'] }
  }
  const state = subject.state
  const spell = resolveSpell(state, spellId)
  if (!spell || spell.level === 0) {
    return { ok: false, errors: ['Only 1st-level or higher spells can be found for the spellbook.'] }
  }
  if (!spellOnCasterList(view, state, spellId)) {
    return { ok: false, errors: [`That spell is not on the ${view.listId} list.`] }
  }
  if ((state.spellbookIds ?? []).includes(spellId)) {
    return { ok: false, errors: ['That spell is already in the spellbook.'] }
  }
  const found = [...(state.wizardFoundSpellIds ?? [])]
  if (found.includes(spellId)) {
    return { ok: true, state: { ...state, wizardFoundSpellIds: found.filter((id) => id !== spellId) } }
  }
  const permitted = permittedSpellLevel(view)
  if (spellAboveCasterLevel(spell.level, permitted)) {
    return {
      ok: false,
      errors: ['A found wizard spell can be recorded for copying only if it is of a level you can prepare.'],
    }
  }
  return { ok: true, state: { ...state, wizardFoundSpellIds: [...found, spellId] } }
}

export function inscribeFoundSpell(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  spellId: string,
): EnginePrepareResult {
  subject = canonicalSubject(subject)
  spellId = canonicalSpellId(spellId)
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
  if (view.collection.kind !== 'spellbook') {
    return { ok: false, errors: ['Only Wizards inscribe a spellbook.'] }
  }
  const state = subject.state
  const found = state.wizardFoundSpellIds ?? []
  if (!found.includes(spellId)) {
    return { ok: false, errors: ['Find the spell first, then inscribe it. Copying from a found spell is not the same as adding it to the book.'] }
  }
  if ((state.spellbookIds ?? []).includes(spellId)) {
    return {
      ok: true,
      state: { ...state, wizardFoundSpellIds: found.filter((id) => id !== spellId) },
    }
  }
  const spell = resolveSpell(state, spellId)
  if (!spell || spell.level === 0) {
    return { ok: false, errors: ['Only 1st-level or higher spells can be inscribed in the spellbook.'] }
  }
  if (!spellOnCasterList(view, state, spellId)) {
    return { ok: false, errors: [`That spell is not on the ${view.listId} list.`] }
  }
  const permitted = permittedSpellLevel(view)
  if (spellAboveCasterLevel(spell.level, permitted)) {
    return {
      ok: false,
      errors: ['A copied wizard spell must be of a level you can prepare.'],
    }
  }
  const book = [...(state.spellbookIds ?? []), spellId]
  return {
    ok: true,
    state: {
      ...state,
      spellbookIds: book,
      wizardFoundSpellIds: found.filter((id) => id !== spellId),
    },
  }
}

/**
 * Add a wizard-list spell directly to the spellbook (creation and the two
 * free spells gained with a Wizard level). Does not write knownSpellIds.
 */
export function learnSpellbookSpell(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  spellId: string,
  options: { enforceTarget?: boolean } = {},
): EnginePrepareResult {
  subject = canonicalSubject(subject)
  spellId = canonicalSpellId(spellId)
  const viewed = casterView(subject, definition)
  if (!viewed.ok) return viewed
  const { view } = viewed
  if (view.collection.kind !== 'spellbook') {
    return { ok: false, errors: ['Only Wizards use a spellbook.'] }
  }
  const state = subject.state
  const spell = resolveSpell(state, spellId)
  if (!spell || spell.level === 0) {
    return { ok: false, errors: ['Cantrips are chosen separately and do not go in the spellbook.'] }
  }
  if (!spellOnCasterList(view, state, spellId)) {
    return { ok: false, errors: [`That spell is not on the ${view.listId} list.`] }
  }
  const book = [...(state.spellbookIds ?? [])]
  if (book.includes(spellId)) {
    if (spellMasteryIds(state).includes(spellId) || signatureSpellIds(state).includes(spellId)) {
      return {
        ok: false,
        errors: [
          'Change Spell Mastery or Signature Spells first. Removing this spell from the book would silently drop those selections.',
        ],
      }
    }
    return {
      ok: true,
      state: {
        ...state,
        spellbookIds: book.filter((id) => id !== spellId),
        preparedSpellIds: (state.preparedSpellIds ?? []).filter((id) => id !== spellId),
      },
    }
  }
  const permitted = permittedSpellLevel(view)
  if (spellAboveCasterLevel(spell.level, permitted)) {
    return {
      ok: false,
      errors: ['A spellbook spell must be of a level you can prepare.'],
    }
  }
  if (options.enforceTarget !== false) {
    const target = wizardSpellbookTargetAt(classLevelNumber(state))
    if (book.length >= target) {
      return {
        ok: false,
        errors: [`The spellbook holds ${book.length} of ${target} spells for this Wizard level. Remove one first, or copy a found spell instead.`],
      }
    }
  }
  return { ok: true, state: { ...state, spellbookIds: [...book, spellId] } }
}
