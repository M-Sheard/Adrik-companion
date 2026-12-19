/**
 * Player-facing spell choice filters.
 *
 * These helpers decide which spells may be offered. Save paths in the class
 * engine still reject illegal picks, including spells already stored above the
 * current maximum.
 */

import type { LibrarySpell } from '../types.ts'
import { permittedSpellLevelForCaster } from './classEngine/index.ts'
import type { SpellcastingView, SpellcastingViewCaster } from './classEngine/types.ts'

export function permittedSpellLevelFromView(view: SpellcastingView | SpellcastingViewCaster | null): number {
  if (!view || view.kind !== 'caster') return 0
  return permittedSpellLevelForCaster(view)
}

/** Always-prepared subclass spells stay off the ordinary catalogue. The same spell id remains ordinary for other classes. */
export function spellShownInOrdinaryCatalogue(
  spellId: string,
  alwaysPreparedIds: readonly string[],
): boolean {
  return !alwaysPreparedIds.includes(spellId)
}

/** Cantrips stay choosable. A stored spell stays visible so it can be reviewed or removed. */
export function spellChoiceOffered(
  spell: Pick<LibrarySpell, 'level'>,
  permitted: number,
  alreadyHeld: boolean,
): boolean {
  if (spell.level <= 0) return true
  if (alreadyHeld) return true
  return spell.level <= permitted
}

export function magicalSecretOffered(
  spell: Pick<LibrarySpell, 'level'>,
  permitted: number,
  alreadyHeld: boolean,
): boolean {
  if (alreadyHeld) return true
  if (spell.level <= 0) return true
  return spell.level <= permitted
}

export function heldSpellIds(state: {
  preparedSpellIds?: string[]
  knownSpellIds?: string[]
  magicalSecretsIds?: string[]
  spellbookIds?: string[]
  wizardFoundSpellIds?: string[]
  knownCantripIds?: string[]
}): Set<string> {
  return new Set([
    ...(state.preparedSpellIds ?? []),
    ...(state.knownSpellIds ?? []),
    ...(state.magicalSecretsIds ?? []),
    ...(state.spellbookIds ?? []),
    ...(state.wizardFoundSpellIds ?? []),
    ...(state.knownCantripIds ?? []),
  ])
}
