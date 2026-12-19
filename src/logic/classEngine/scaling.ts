/**
 * Level-based scaling values already declared on feature mechanics.
 * Used by Features. Not a generic rules presentation framework.
 */

import type { ResolvedFeature } from './types.ts'
import { moonWildShapeCrAt } from './companions.ts'
import { wildShapeLimitsAt } from './production/druid2014.ts'
import { stringTable, valueAtMinLevel } from './tables.ts'

export type ScalingReadout = {
  id: string
  title: string
  value: string
  description: string
  note: string
}

function stringParamTable(params: Record<string, unknown> | undefined, key: string): Record<number, string> | null {
  return stringTable(params?.[key])
}

function numberParamTable(params: Record<string, unknown> | undefined, key: string): Record<number, string> | null {
  const raw = params?.[key]
  if (!raw || typeof raw !== 'object') return null
  const table: Record<number, string> = {}
  for (const [rawKey, rawValue] of Object.entries(raw as Record<string, unknown>)) {
    const level = Number(rawKey)
    if (!Number.isFinite(level)) continue
    if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
      table[level] = String(rawValue)
    } else if (typeof rawValue === 'string' && rawValue) {
      table[level] = rawValue
    }
  }
  return Object.keys(table).length ? table : null
}

function readoutForMechanic(
  feature: ResolvedFeature,
  mechanicId: string,
  params: Record<string, unknown> | undefined,
  classLevel: number,
  features: ResolvedFeature[],
): ScalingReadout | null {
  if (mechanicId === 'sneak-attack-dice') {
    const table = stringParamTable(params, 'diceByLevel')
    const dice = table ? valueAtMinLevel(table, classLevel) : null
    if (!dice) return null
    return {
      id: feature.id,
      title: feature.name,
      value: dice,
      description: feature.description,
      note: `At class level ${classLevel}, ${feature.name} is ${dice}. Roll this when the table conditions are met.`,
    }
  }
  if (mechanicId === 'rage-while-active') {
    const table = numberParamTable(params, 'damageByLevel')
    const bonus = table ? valueAtMinLevel(table, classLevel) : null
    if (!bonus) return null
    return {
      id: feature.id,
      title: 'Rage damage',
      value: `+${bonus}`,
      description: feature.description,
      note: `At class level ${classLevel}, Rage melee weapon attacks using Strength deal +${bonus} damage while you are raging. Resistance and the attack advantage/disadvantage rules are not applied automatically.`,
    }
  }
  if (mechanicId === 'martial-arts-die') {
    const table = stringParamTable(params, 'dieByMinLevel')
    const die = table ? valueAtMinLevel(table, classLevel) : null
    if (!die) return null
    return {
      id: feature.id,
      title: 'Martial Arts die',
      value: die,
      description: feature.description,
      note: `At class level ${classLevel}, your Martial Arts die is ${die}. The app does not roll unarmed strikes or Monk weapons for you.`,
    }
  }
  if (mechanicId === 'unarmoured-movement') {
    const table = numberParamTable(params, 'speedBonusByMinLevel')
    const feet = table ? valueAtMinLevel(table, classLevel) : null
    if (!feet) return null
    return {
      id: feature.id,
      title: feature.name,
      value: `+${feet} ft`,
      description: feature.description,
      note: `At class level ${classLevel}, your walking speed increases by ${feet} feet while you are not wearing armour and not using a shield. Add this on the Character tab if you use it; the app does not change Speed automatically.`,
    }
  }
  if (mechanicId === 'destroy-undead') {
    const table = stringParamTable(params, 'crByMinLevel')
    const cr = table ? valueAtMinLevel(table, classLevel) : null
    if (!cr) return null
    return {
      id: feature.id,
      title: feature.name,
      value: `CR ${cr}`,
      description: feature.description,
      note: `At class level ${classLevel}, undead of CR ${cr} or lower that fail the Turn Undead saving throw are destroyed.`,
    }
  }
  if (mechanicId === 'bardic-inspiration-die' || mechanicId === 'song-of-rest-die') {
    const table = stringParamTable(params, 'dieByMinLevel')
    const die = table ? valueAtMinLevel(table, classLevel) : null
    if (!die) return null
    return {
      id: feature.id,
      title: mechanicId === 'bardic-inspiration-die' ? 'Bardic Inspiration die' : 'Song of Rest die',
      value: die,
      description: feature.description,
      note:
        mechanicId === 'bardic-inspiration-die'
          ? `At class level ${classLevel}, Bardic Inspiration is a ${die}. Hand the die to the creature; the app does not add it to rolls.`
          : `At class level ${classLevel}, Song of Rest uses a ${die}. The app does not add hit points automatically.`,
    }
  }
  if (mechanicId === 'wild-shape') {
    const limits = wildShapeLimitsAt(classLevel)
    if (!limits) return null
    const moon = features.some((row) => row.id === 'druid-moon-circle-forms')
    const moonCr = moon ? moonWildShapeCrAt(classLevel) : null
    const cr = moonCr ?? limits.cr
    const hours = Math.max(1, Math.floor(classLevel / 2))
    const movement = limits.flying
      ? 'Flying speeds are permitted'
      : limits.swimming
        ? 'Swimming speeds are permitted. Flying speeds remain prohibited'
        : 'Swimming and flying speeds are prohibited'
    const circle = moon
      ? `Circle of the Moon Circle Forms: CR ${cr} or lower at class level ${classLevel}. Swimming and flying still follow the Wild Shape table.`
      : `At class level ${classLevel}, you can assume a beast form of CR ${cr} or lower.`
    return {
      id: feature.id,
      title: feature.name,
      value: `CR ${cr}`,
      description: feature.description,
      note: `${circle} ${movement}. The form lasts up to ${hours} hour${hours === 1 ? '' : 's'}. The app tracks uses only; it does not validate or manage individual beast forms.`,
    }
  }
  return null
}

export function scalingReadoutsFromFeatures(features: ResolvedFeature[], classLevel: number): ScalingReadout[] {
  const out: ScalingReadout[] = []
  const seen = new Set<string>()
  for (const feature of features) {
    for (const mechanic of feature.mechanics) {
      const readout = readoutForMechanic(feature, mechanic.mechanicId, mechanic.params, classLevel, features)
      if (!readout) continue
      const key = `${readout.id}:${mechanic.mechanicId}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push(readout)
    }
  }
  return out
}
