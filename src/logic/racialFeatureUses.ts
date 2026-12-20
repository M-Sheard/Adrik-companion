import type { CharacterState } from '../types.ts'

export function racialFeatureUsed(state: CharacterState, featureId: string): boolean {
  return state.racialFeatureUses?.[featureId] === true
}

export function markRacialFeatureUsed(
  state: CharacterState,
  featureId: string,
): { ok: true; state: CharacterState } | { ok: false; state: CharacterState; error: string } {
  if (!(state.racialFeatureIds ?? []).includes(featureId)) {
    return { ok: false, state, error: 'This character does not have that racial feature.' }
  }
  if (racialFeatureUsed(state, featureId)) {
    return { ok: false, state, error: 'This racial feature has already been used since its last rest reset.' }
  }
  return {
    ok: true,
    state: {
      ...state,
      racialFeatureUses: { ...(state.racialFeatureUses ?? {}), [featureId]: true },
    },
  }
}

export function dragonbornBreathWeaponDamage(level: number): string {
  const dice = level >= 16 ? 5 : level >= 11 ? 4 : level >= 6 ? 3 : 2
  return dice + 'd6'
}
