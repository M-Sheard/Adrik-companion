/**
 * Player-facing creature and form tracking.
 *
 * The app does not run combat for beasts, familiars, or Wild Shape. These
 * records store HP, AC, CR, and notes so the player can apply table results.
 */

import type { CharacterState, CompanionKind, CompanionRecord } from '../../types.ts'

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `companion-${Date.now()}`
}

export function emptyCompanion(kind: CompanionKind, name = ''): CompanionRecord {
  return {
    id: newId(),
    kind,
    name: name || defaultName(kind),
    creatureType: kind === 'beast-companion' || kind === 'wild-shape' ? 'beast' : '',
    size: '',
    cr: '',
    maxHp: 1,
    currentHp: 1,
    ac: 10,
    speed: '',
    notes: '',
  }
}

function defaultName(kind: CompanionKind): string {
  if (kind === 'wild-shape') return 'Wild Shape form'
  if (kind === 'beast-companion') return 'Beast companion'
  if (kind === 'familiar') return 'Familiar'
  if (kind === 'undead-thrall') return 'Undead thrall'
  return 'Companion'
}

export function upsertCompanion(state: CharacterState, companion: CompanionRecord): CharacterState {
  const list = [...(state.companions ?? [])]
  const index = list.findIndex((row) => row.id === companion.id)
  const next = {
    ...companion,
    maxHp: Math.max(0, Math.floor(companion.maxHp) || 0),
    currentHp: Math.max(0, Math.floor(companion.currentHp) || 0),
    ac: Math.floor(companion.ac) || 0,
  }
  next.currentHp = Math.min(next.maxHp, next.currentHp)
  if (index >= 0) list[index] = next
  else list.push(next)
  return { ...state, companions: list }
}

export function removeCompanion(state: CharacterState, companionId: string): CharacterState {
  const list = (state.companions ?? []).filter((row) => row.id !== companionId)
  const next: CharacterState = { ...state, companions: list }
  if (state.activeFormId === companionId) next.activeFormId = null
  if (!list.length) delete next.companions
  return next
}

export function applyCompanionHp(
  state: CharacterState,
  companionId: string,
  currentHp: number,
): CharacterState {
  const list = (state.companions ?? []).map((row) => {
    if (row.id !== companionId) return row
    const nextHp = Math.min(row.maxHp, Math.max(0, Math.floor(currentHp) || 0))
    const official = row.origin === 'find-familiar' || row.origin === 'pact-of-the-chain' || row.origin === 'beast-master'
    if (official && nextHp <= 0) {
      return { ...row, currentHp: 0, status: 'dead' as const }
    }
    return { ...row, currentHp: nextHp }
  })
  return { ...state, companions: list }
}

export function setActiveForm(state: CharacterState, companionId: string | null): CharacterState {
  if (companionId && !(state.companions ?? []).some((row) => row.id === companionId)) {
    return state
  }
  return { ...state, activeFormId: companionId }
}

export function moonWildShapeCrAt(classLevel: number): string | null {
  if (classLevel < 2) return null
  if (classLevel >= 18) return '6'
  if (classLevel >= 15) return '5'
  if (classLevel >= 12) return '4'
  if (classLevel >= 9) return '3'
  if (classLevel >= 6) return '2'
  return '1'
}

export function beastMasterCompanionUsesAt(classLevel: number): number {
  return classLevel >= 3 ? 1 : 0
}

/** 2014 Ranger’s Companion: HP maximum is the beast’s HP or four times Ranger level. */
export function beastMasterCompanionHpMax(beastHp: number, rangerLevel: number): number {
  const beast = Math.max(0, Math.floor(beastHp) || 0)
  const floor = Math.max(0, Math.floor(rangerLevel) * 4)
  return Math.max(beast, floor)
}
