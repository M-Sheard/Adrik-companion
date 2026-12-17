/**
 * Authoritative ordinary-slot and Pact Magic tables for the class engine.
 *
 * ClassLevelRow must not duplicate these vectors. The 2014 full-caster and
 * half-caster tables are production math used by 2014 Cleric, Paladin, and
 * Druid. Other tables remain architecture-fixture until their production
 * classes exist.
 */

import { RULESET_2014_5E, RULESET_2024_5E, type RulesetId } from '../../types.ts'

/** Ordinary 1–9 maxes. Index 0 = 1st-level slots. */
export type SlotTable = Record<number, number[]>

/** Pact: one slot level and a count, not nine rows. */
export type PactTable = Record<number, { slotLevel: number; count: number }>

export type SlotTableOrigin = 'architecture-fixture' | 'production'

export type SlotTableEntry = {
  id: string
  ruleset: RulesetId
  origin: SlotTableOrigin
  levels: SlotTable
}

export type PactTableEntry = {
  id: string
  ruleset: RulesetId
  origin: SlotTableOrigin
  levels: PactTable
}

function fillFrom(changes: Record<number, number[]>): SlotTable {
  const table: SlotTable = {}
  let current: number[] = [0]
  for (let level = 1; level <= 20; level += 1) {
    if (changes[level]) current = changes[level]!
    table[level] = [...current]
  }
  return table
}

function fillPact(changes: Record<number, { slotLevel: number; count: number }>): PactTable {
  const table: PactTable = {}
  let current = { slotLevel: 1, count: 0 }
  for (let level = 1; level <= 20; level += 1) {
    if (changes[level]) current = changes[level]!
    table[level] = { ...current }
  }
  return table
}

/** 2014 PHB full-caster Spellcasting table (Cleric, Wizard, Bard, Druid, Sorcerer). */
const FULL_CASTER_2014: SlotTable = fillFrom({
  1: [2],
  2: [3],
  3: [4, 2],
  4: [4, 3],
  5: [4, 3, 2],
  6: [4, 3, 3],
  7: [4, 3, 3, 1],
  8: [4, 3, 3, 2],
  9: [4, 3, 3, 3, 1],
  10: [4, 3, 3, 3, 2],
  11: [4, 3, 3, 3, 2, 1],
  12: [4, 3, 3, 3, 2, 1],
  13: [4, 3, 3, 3, 2, 1, 1],
  14: [4, 3, 3, 3, 2, 1, 1],
  15: [4, 3, 3, 3, 2, 1, 1, 1],
  16: [4, 3, 3, 3, 2, 1, 1, 1],
  17: [4, 3, 3, 3, 2, 1, 1, 1, 1],
  18: [4, 3, 3, 3, 3, 1, 1, 1, 1],
  19: [4, 3, 3, 3, 3, 2, 1, 1, 1],
  20: [4, 3, 3, 3, 3, 2, 2, 1, 1],
})

/** Same numbers as 2014, distinct id so a 2024 definition cannot load 2014. */
const FULL_CASTER_2024: SlotTable = fillFrom({
  1: [2],
  2: [3],
  3: [4, 2],
  4: [4, 3],
  5: [4, 3, 2],
  6: [4, 3, 3],
  7: [4, 3, 3, 1],
  8: [4, 3, 3, 2],
  9: [4, 3, 3, 3, 1],
  10: [4, 3, 3, 3, 2],
  11: [4, 3, 3, 3, 2, 1],
  12: [4, 3, 3, 3, 2, 1],
  13: [4, 3, 3, 3, 2, 1, 1],
  14: [4, 3, 3, 3, 2, 1, 1],
  15: [4, 3, 3, 3, 2, 1, 1, 1],
  16: [4, 3, 3, 3, 2, 1, 1, 1],
  17: [4, 3, 3, 3, 2, 1, 1, 1, 1],
  18: [4, 3, 3, 3, 3, 1, 1, 1, 1],
  19: [4, 3, 3, 3, 3, 2, 1, 1, 1],
  20: [4, 3, 3, 3, 3, 2, 2, 1, 1],
})

/** 2014 Paladin / Ranger. First slots at class 2. */
const HALF_CASTER_2014: SlotTable = fillFrom({
  1: [0],
  2: [2],
  3: [3],
  4: [3],
  5: [4, 2],
  6: [4, 2],
  7: [4, 3],
  8: [4, 3],
  9: [4, 3, 2],
  10: [4, 3, 2],
  11: [4, 3, 3],
  12: [4, 3, 3],
  13: [4, 3, 3, 1],
  14: [4, 3, 3, 1],
  15: [4, 3, 3, 2],
  16: [4, 3, 3, 2],
  17: [4, 3, 3, 3, 1],
  18: [4, 3, 3, 3, 1],
  19: [4, 3, 3, 3, 2],
  20: [4, 3, 3, 3, 2],
})

/** 2024-shaped half caster: slots at class 1, distinct from 2014. */
const HALF_CASTER_2024: SlotTable = fillFrom({
  1: [2],
  2: [2],
  3: [3],
  4: [3],
  5: [4, 2],
  6: [4, 2],
  7: [4, 3],
  8: [4, 3],
  9: [4, 3, 2],
  10: [4, 3, 2],
  11: [4, 3, 3],
  12: [4, 3, 3],
  13: [4, 3, 3, 1],
  14: [4, 3, 3, 1],
  15: [4, 3, 3, 2],
  16: [4, 3, 3, 2],
  17: [4, 3, 3, 3, 1],
  18: [4, 3, 3, 3, 1],
  19: [4, 3, 3, 3, 2],
  20: [4, 3, 3, 3, 2],
})

/** 2014 Eldritch Knight / Arcane Trickster shaped. First slots at class 3. */
const THIRD_CASTER_2014: SlotTable = fillFrom({
  1: [0],
  2: [0],
  3: [2],
  4: [3],
  5: [3],
  6: [3],
  7: [4, 2],
  8: [4, 2],
  9: [4, 2],
  10: [4, 3],
  11: [4, 3],
  12: [4, 3],
  13: [4, 3, 2],
  14: [4, 3, 2],
  15: [4, 3, 2],
  16: [4, 3, 3],
  17: [4, 3, 3],
  18: [4, 3, 3],
  19: [4, 3, 3, 1],
  20: [4, 3, 3, 1],
})

const PACT_2014: PactTable = fillPact({
  1: { slotLevel: 1, count: 1 },
  2: { slotLevel: 1, count: 2 },
  3: { slotLevel: 2, count: 2 },
  5: { slotLevel: 3, count: 2 },
  7: { slotLevel: 4, count: 2 },
  9: { slotLevel: 5, count: 2 },
  11: { slotLevel: 5, count: 3 },
  17: { slotLevel: 5, count: 4 },
})

const PACT_2024: PactTable = fillPact({
  1: { slotLevel: 1, count: 1 },
  2: { slotLevel: 1, count: 2 },
  3: { slotLevel: 2, count: 2 },
  5: { slotLevel: 3, count: 2 },
  7: { slotLevel: 4, count: 2 },
  9: { slotLevel: 5, count: 2 },
  11: { slotLevel: 5, count: 3 },
  17: { slotLevel: 5, count: 4 },
})

const SLOT_TABLES: Record<string, SlotTableEntry> = {
  'full-caster-2014': {
    id: 'full-caster-2014',
    ruleset: RULESET_2014_5E,
    origin: 'production',
    levels: FULL_CASTER_2014,
  },
  'full-caster-2024': {
    id: 'full-caster-2024',
    ruleset: RULESET_2024_5E,
    origin: 'architecture-fixture',
    levels: FULL_CASTER_2024,
  },
  'half-caster-2014': {
    id: 'half-caster-2014',
    ruleset: RULESET_2014_5E,
    origin: 'production',
    levels: HALF_CASTER_2014,
  },
  'half-caster-2024': {
    id: 'half-caster-2024',
    ruleset: RULESET_2024_5E,
    origin: 'architecture-fixture',
    levels: HALF_CASTER_2024,
  },
  'third-caster-2014': {
    id: 'third-caster-2014',
    ruleset: RULESET_2014_5E,
    origin: 'architecture-fixture',
    levels: THIRD_CASTER_2014,
  },
}

const PACT_TABLES: Record<string, PactTableEntry> = {
  'pact-2014': {
    id: 'pact-2014',
    ruleset: RULESET_2014_5E,
    origin: 'architecture-fixture',
    levels: PACT_2014,
  },
  'pact-2024': {
    id: 'pact-2024',
    ruleset: RULESET_2024_5E,
    origin: 'architecture-fixture',
    levels: PACT_2024,
  },
}

export function slotTableEntry(id: string): SlotTableEntry | null {
  return SLOT_TABLES[id] ?? null
}

export function pactTableEntry(id: string): PactTableEntry | null {
  return PACT_TABLES[id] ?? null
}

export function validateSlotTable(id: string, table: SlotTable): string[] {
  const errors: string[] = []
  const levels = Object.keys(table).map(Number)
  for (const level of levels) {
    if (!Number.isInteger(level) || level < 1 || level > 20) {
      errors.push(`Slot table "${id}" has a level outside 1–20 (${String(level)}).`)
    }
  }
  for (let level = 1; level <= 20; level += 1) {
    const vector = table[level]
    if (!vector) {
      errors.push(`Slot table "${id}" is missing level ${level}.`)
      continue
    }
    if (vector.length < 1 || vector.length > 9) {
      errors.push(`Slot table "${id}" level ${level} must have 1–9 slot counts.`)
    }
    if (vector.some((count) => !Number.isInteger(count) || count < 0)) {
      errors.push(`Slot table "${id}" level ${level} has a negative or non-integer count.`)
    }
  }
  return errors
}

export function validatePactTable(id: string, table: PactTable): string[] {
  const errors: string[] = []
  const levels = Object.keys(table).map(Number)
  for (const level of levels) {
    if (!Number.isInteger(level) || level < 1 || level > 20) {
      errors.push(`Pact table "${id}" has a level outside 1–20 (${String(level)}).`)
    }
  }
  for (let level = 1; level <= 20; level += 1) {
    const row = table[level]
    if (!row) {
      errors.push(`Pact table "${id}" is missing level ${level}.`)
      continue
    }
    if (!Number.isInteger(row.count) || row.count < 0) {
      errors.push(`Pact table "${id}" level ${level} has invalid count ${String(row.count)}.`)
    }
    if (!Number.isInteger(row.slotLevel) || row.slotLevel < 1 || row.slotLevel > 9) {
      errors.push(`Pact table "${id}" level ${level} has invalid slot level ${String(row.slotLevel)}.`)
    }
  }
  return errors
}

export function validateRegisteredTables(): string[] {
  const errors: string[] = []
  for (const entry of Object.values(SLOT_TABLES)) {
    errors.push(...validateSlotTable(entry.id, entry.levels))
  }
  for (const entry of Object.values(PACT_TABLES)) {
    errors.push(...validatePactTable(entry.id, entry.levels))
  }
  return errors
}

export function ordinarySlotsAt(id: string, classLevel: number): number[] | null {
  const entry = SLOT_TABLES[id]
  if (!entry) return null
  const lvl = Math.max(1, Math.min(20, Math.floor(classLevel) || 1))
  const vector = entry.levels[lvl]
  return vector ? [...vector] : null
}

export function pactSlotsAt(id: string, classLevel: number): { slotLevel: number; count: number } | null {
  const entry = PACT_TABLES[id]
  if (!entry) return null
  const lvl = Math.max(1, Math.min(20, Math.floor(classLevel) || 1))
  const row = entry.levels[lvl]
  return row ? { ...row } : null
}

/** Pad a 1–9 vector to length 9. */
export function padSlotMaxes(vector: number[] | null): number[] | null {
  if (!vector) return null
  const padded = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  for (let i = 0; i < Math.min(9, vector.length); i += 1) {
    padded[i] = vector[i] ?? 0
  }
  return padded
}
