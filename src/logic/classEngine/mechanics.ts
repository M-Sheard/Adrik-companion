import type { MechanicInspection, MechanicRef } from './types.ts'

/**
 * Closed set of mechanic ids the engine recognises.
 * Handlers themselves are not implemented in 2.4B — registration only.
 */
export const REGISTERED_MECHANIC_IDS = [
  'rage-while-active',
  'sneak-attack-dice',
  'heal-bonus-on-spell',
  'unarmoured-defence',
  'martial-arts-die',
  'unarmoured-movement',
  'extra-attack',
  'action-surge',
  'pact-magic',
  'arcane-recovery',
  'grant-proficiency',
  'grant-armor-training',
  'skill-check-bonus',
  'cantrip-damage-ability-mod',
  'destroy-undead',
  'divine-intervention',
  'wild-shape',
  'bardic-inspiration-die',
  'song-of-rest-die',
  'magical-secrets',
] as const

export type RegisteredMechanicId = (typeof REGISTERED_MECHANIC_IDS)[number]

const REGISTERED = new Set<string>(REGISTERED_MECHANIC_IDS)

const REQUIRED_PARAM: Partial<Record<RegisteredMechanicId, string>> = {
  'sneak-attack-dice': 'diceByLevel',
  'grant-proficiency': 'proficiencies',
  'grant-armor-training': 'kinds',
  'unarmoured-defence': 'abilities',
  'martial-arts-die': 'dieByMinLevel',
  'unarmoured-movement': 'speedBonusByMinLevel',
  'cantrip-damage-ability-mod': 'ability',
  'destroy-undead': 'crByMinLevel',
  'divine-intervention': 'mode',
  'wild-shape': 'crByMinLevel',
  'bardic-inspiration-die': 'dieByMinLevel',
  'song-of-rest-die': 'dieByMinLevel',
  'magical-secrets': 'count',
}

export function isRegisteredMechanic(id: string): id is RegisteredMechanicId {
  return REGISTERED.has(id)
}

export function inspectMechanic(ref: MechanicRef): MechanicInspection {
  if (!isRegisteredMechanic(ref.mechanicId)) {
    return {
      mechanicId: ref.mechanicId,
      ok: false,
      registered: false,
      reason: `Unregistered mechanic "${ref.mechanicId}".`,
    }
  }
  const required = REQUIRED_PARAM[ref.mechanicId]
  if (required) {
    const value = ref.params?.[required]
    if (value == null) {
      return {
        mechanicId: ref.mechanicId,
        ok: false,
        registered: true,
        reason: `Mechanic "${ref.mechanicId}" is missing required param "${required}".`,
      }
    }
  }
  return { mechanicId: ref.mechanicId, ok: true, registered: true }
}

export function inspectMechanics(refs: MechanicRef[]): MechanicInspection[] {
  return refs.map(inspectMechanic)
}

export function mechanicsFromFeatures(refs: MechanicRef[]): {
  accepted: MechanicRef[]
  rejected: MechanicInspection[]
} {
  const accepted: MechanicRef[] = []
  const rejected: MechanicInspection[] = []
  for (const ref of refs) {
    const inspection = inspectMechanic(ref)
    if (inspection.ok) accepted.push(ref)
    else rejected.push(inspection)
  }
  return { accepted, rejected }
}
