import type { CharacterState, RacialSpellGrant } from '../types.ts'

export function racialSpellGrant(state: CharacterState, spellId: string): RacialSpellGrant | null {
  return (state.racialSpellGrants ?? []).find((grant) => grant.spellId === spellId) ?? null
}

export function racialSpellUsesRemaining(state: CharacterState, spellId: string): number {
  const grant = racialSpellGrant(state, spellId)
  if (!grant || state.identity.level < grant.minimumLevel) return 0
  return Math.max(0, grant.usesPerLongRest - (state.racialSpellUses?.[spellId] ?? 0))
}

export function markRacialSpellUsed(
  state: CharacterState,
  spellId: string,
): { ok: true; state: CharacterState } | { ok: false; state: CharacterState; error: string } {
  const grant = racialSpellGrant(state, spellId)
  if (!grant) return { ok: false, state, error: 'This character does not have that racial spell.' }
  if (state.identity.level < grant.minimumLevel) {
    return { ok: false, state, error: `${spellId} is not available until character level ${grant.minimumLevel}.` }
  }
  const used = state.racialSpellUses?.[spellId] ?? 0
  if (used >= grant.usesPerLongRest) {
    return { ok: false, state, error: 'This racial spell has already been used since the last long rest.' }
  }
  return {
    ok: true,
    state: {
      ...state,
      racialSpellUses: { ...(state.racialSpellUses ?? {}), [spellId]: used + 1 },
    },
  }
}
