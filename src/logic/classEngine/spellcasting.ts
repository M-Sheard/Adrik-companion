import { progressionRow } from './definition.ts'
import type {
  ClassEngineDefinition,
  SpellcastingDelta,
  SpellcastingSnapshot,
} from './types.ts'

function pactFrom(
  definition: ClassEngineDefinition,
  level: number,
): { slotLevel: number; count: number } | null {
  if (definition.spellcasting?.slotProgression !== 'pact') return null
  const row = progressionRow(definition, level)
  if (!row || row.pactSlotCount == null || row.pactSlotLevel == null) return null
  return { slotLevel: row.pactSlotLevel, count: row.pactSlotCount }
}

function slotsFrom(definition: ClassEngineDefinition, level: number): number[] | null {
  if (!definition.spellcasting || definition.spellcasting.slotProgression === 'none') return null
  if (definition.spellcasting.slotProgression === 'pact') return null
  return progressionRow(definition, level)?.spellSlots ?? null
}

/** Snapshot of spellcasting *tables* at a class level. Does not compute 2014 prepared math. */
export function spellcastingSnapshot(
  definition: ClassEngineDefinition,
  classLevel: number,
): SpellcastingSnapshot | null {
  const spec = definition.spellcasting
  if (!spec) return null
  const row = progressionRow(definition, classLevel)
  return {
    ability: spec.ability,
    slotProgression: spec.slotProgression,
    prepared: spec.prepared,
    listId: spec.listId,
    cantripsKnown: spec.cantrips === 'table' ? (row?.cantripsKnown ?? null) : null,
    preparedSpells: spec.prepared === 'table' ? (row?.preparedSpells ?? null) : null,
    spellsKnown: spec.prepared === 'known' ? (row?.spellsKnown ?? null) : null,
    spellSlots: slotsFrom(definition, classLevel),
    pactSlots: pactFrom(definition, classLevel),
    ritual: spec.ritual,
  }
}

export function spellcastingDelta(
  definition: ClassEngineDefinition,
  fromLevel: number,
  toLevel: number,
): SpellcastingDelta | null {
  const from = spellcastingSnapshot(definition, fromLevel)
  const to = spellcastingSnapshot(definition, toLevel)
  if (!from && !to) return null
  return {
    cantripsKnown: { from: from?.cantripsKnown ?? null, to: to?.cantripsKnown ?? null },
    preparedSpells: { from: from?.preparedSpells ?? null, to: to?.preparedSpells ?? null },
    spellsKnown: { from: from?.spellsKnown ?? null, to: to?.spellsKnown ?? null },
    spellSlots: { from: from?.spellSlots ?? null, to: to?.spellSlots ?? null },
    pactSlots: { from: from?.pactSlots ?? null, to: to?.pactSlots ?? null },
  }
}
