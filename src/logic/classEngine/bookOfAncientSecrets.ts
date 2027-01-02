/**
 * 2014 PHB Book of Ancient Secrets (Warlock Eldritch Invocation).
 *
 * Prerequisite: Pact of the Tome.
 * On taking the invocation, the Warlock chooses two 1st-level spells that have
 * the ritual tag from any class's spell list. Those spells appear in the Book
 * of Shadows and do not count against the number of spells known.
 *
 * Additional rituals found on adventures may be transcribed into the book if
 * the spell's level is no higher than half the Warlock level (rounded up) and
 * the spell has the ritual tag.
 *
 * Stored on CharacterState.bookOfAncientSecretsIds — never merged into
 * knownSpellIds.
 */

import { allClassListSpells, canonicalSpellId, isCustomSpellId, resolveSpell, spellIdListIncludes } from '../../data/spellLibrary.ts'
import type { CharacterState, LibrarySpell } from '../../types.ts'
import { classLevelNumber } from './definition.ts'

export const BOOK_OF_ANCIENT_SECRETS_INVOCATION_ID = 'book-of-ancient-secrets' as const
export const WARLOCK_ANCIENT_SECRETS_FEATURE_ID = 'warlock-ancient-secrets-rituals' as const

export function hasBookOfAncientSecrets(state: CharacterState): boolean {
  const primary = state.classes[0]
  if (!primary || primary.classId !== 'warlock') return false
  const invocations = primary.choices['warlock-eldritch-invocations'] ?? []
  const boon = primary.choices['warlock-pact-boon'] ?? []
  return boon.includes('tome') && invocations.includes(BOOK_OF_ANCIENT_SECRETS_INVOCATION_ID)
}

/** 2014 PHB: half your warlock level (rounded up). */
export function maxBookRitualSpellLevel(warlockLevel: number): number {
  return Math.max(1, Math.ceil(Math.max(1, Math.floor(warlockLevel) || 1) / 2))
}

/**
 * 2014 PHB: transcribing an additional ritual takes 2 hours and 50 gp of rare
 * inks per spell level. Reference only — the app does not track time or gold.
 * The two starting rituals from the invocation have no transcription cost.
 */
export function bookRitualTranscriptionCost(spellLevel: number): { hours: number; gp: number } {
  const level = Math.max(1, Math.floor(spellLevel) || 1)
  return { hours: 2 * level, gp: 50 * level }
}

export function eligibleFirstLevelRituals(): LibrarySpell[] {
  return allClassListSpells()
    .filter((spell) => spell.level === 1 && spell.ritual)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function eligibleBookRituals(state: CharacterState): LibrarySpell[] {
  const maxLevel = maxBookRitualSpellLevel(classLevelNumber(state))
  const seen = new Set<string>()
  const out: LibrarySpell[] = []
  for (const spell of [...allClassListSpells(), ...(state.customLibrarySpells ?? [])]) {
    if (seen.has(spell.id)) continue
    if (!spell.ritual || spell.level < 1 || spell.level > maxLevel) continue
    seen.add(spell.id)
    out.push(spell)
  }
  return out.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
}

export function bookOfAncientSecretsSpellIds(state: CharacterState): string[] {
  if (!hasBookOfAncientSecrets(state)) return []
  const initial = state.classes[0]?.choices[WARLOCK_ANCIENT_SECRETS_FEATURE_ID] ?? []
  const inscribed = state.bookOfAncientSecretsIds ?? []
  const seen = new Set<string>()
  const out: string[] = []
  for (const id of [...initial, ...inscribed]) {
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

export function inscribeBookOfAncientSecretsRitual(
  state: CharacterState,
  spellId: string,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  if (!hasBookOfAncientSecrets(state)) {
    return { ok: false, errors: ['Book of Ancient Secrets requires Pact of the Tome and the Book of Ancient Secrets invocation.'] }
  }
  const canonicalId = canonicalSpellId(spellId)
  const spell = resolveSpell(state, canonicalId)
  if (!spell) return { ok: false, errors: [`Unknown spell "${spellId}".`] }
  if (!spell.ritual) return { ok: false, errors: ['Only spells with the ritual tag can be inscribed into the Book of Shadows.'] }
  if (spell.level < 1) return { ok: false, errors: ['Cantrips cannot be inscribed as Book of Ancient Secrets rituals.'] }
  const maxLevel = maxBookRitualSpellLevel(classLevelNumber(state))
  if (spell.level > maxLevel) {
    return {
      ok: false,
      errors: [`At Warlock level ${classLevelNumber(state)}, Book of Ancient Secrets rituals can be at most level ${maxLevel}.`],
    }
  }
  if (!isCustomSpellId(state, canonicalId) && !allClassListSpells().some((row) => row.id === canonicalId)) {
    return { ok: false, errors: ['Choose a ritual spell from a class list or your custom spell library.'] }
  }
  const current = state.bookOfAncientSecretsIds ?? []
  if (spellIdListIncludes(current, canonicalId)) return { ok: true, state }
  return {
    ok: true,
    state: { ...state, bookOfAncientSecretsIds: [...current, canonicalId] },
  }
}

export function removeBookOfAncientSecretsRitual(
  state: CharacterState,
  spellId: string,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const initial = state.classes[0]?.choices[WARLOCK_ANCIENT_SECRETS_FEATURE_ID] ?? []
  if (initial.includes(spellId)) {
    return {
      ok: false,
      errors: ['Your two starting Book of Ancient Secrets rituals are managed on the Features choice.'],
    }
  }
  const next = (state.bookOfAncientSecretsIds ?? []).filter((id) => id !== spellId)
  const copy: CharacterState = { ...state }
  if (next.length) copy.bookOfAncientSecretsIds = next
  else delete copy.bookOfAncientSecretsIds
  return { ok: true, state: copy }
}
