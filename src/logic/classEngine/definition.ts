import type { ClassLevel } from '../../types.ts'
import type { CharacterState } from '../../types.ts'
import {
  pactTableEntry,
  slotTableEntry,
  validatePactTable,
  validateSlotTable,
} from './slotTables.ts'
import type {
  ClassEngineDefinition,
  ClassLevelRow,
  FeatureDefinition,
  PreparationChange,
  ResourceDefinition,
  SpellcastingDefinition,
  SubclassEngineDefinition,
} from './types.ts'

export function primaryClassLevel(state: CharacterState): ClassLevel | null {
  return state.classes[0] ?? null
}

export function classLevelNumber(state: CharacterState): number {
  return primaryClassLevel(state)?.levels ?? state.identity.level
}

export function progressionRow(definition: ClassEngineDefinition, level: number): ClassLevelRow | null {
  const lvl = Math.max(1, Math.min(20, Math.floor(level) || 1))
  return definition.progression.find((row) => row.level === lvl) ?? null
}

export function allFeatures(definition: ClassEngineDefinition): FeatureDefinition[] {
  return [...definition.features, ...definition.subclasses.flatMap((row) => row.features)]
}

export function featureById(definition: ClassEngineDefinition, featureId: string): FeatureDefinition | null {
  return allFeatures(definition).find((feature) => feature.id === featureId) ?? null
}

export function subclassOf(
  definition: ClassEngineDefinition,
  subclassId: string | null,
): SubclassEngineDefinition | null {
  if (!subclassId) return null
  return definition.subclasses.find((row) => row.id === subclassId) ?? null
}

export function allResources(definition: ClassEngineDefinition): ResourceDefinition[] {
  return [...definition.resources, ...definition.subclasses.flatMap((row) => row.resources)]
}

export function engineReadiness(
  definition: ClassEngineDefinition,
): { ok: true } | { ok: false; errors: string[] } {
  const errors: string[] = []
  if (!definition.implemented) {
    errors.push(`${definition.name} (${definition.ruleset}) is not implemented in the class engine.`)
  }
  const counts = new Map<number, number>()
  for (const row of definition.progression) {
    const level = row.level
    if (!Number.isInteger(level) || level < 1 || level > 20) {
      errors.push(`Progression row has invalid level ${String(level)}.`)
      continue
    }
    counts.set(level, (counts.get(level) ?? 0) + 1)
  }
  for (let level = 1; level <= 20; level += 1) {
    const count = counts.get(level) ?? 0
    if (count === 0) errors.push(`Progression is missing level ${level}.`)
    if (count > 1) errors.push(`Progression has ${count} rows for level ${level}.`)
  }
  errors.push(...spellcastingReadinessErrors(definition))
  return errors.length ? { ok: false, errors } : { ok: true }
}

function leftoverSlotColumns(row: ClassLevelRow): string[] {
  const errors: string[] = []
  if (row.spellSlots) {
    errors.push(`Progression level ${row.level} still authors spellSlots; use the slot registry.`)
  }
  if (row.pactSlotLevel != null || row.pactSlotCount != null) {
    errors.push(`Progression level ${row.level} still authors pact slot columns; use the pact registry.`)
  }
  return errors
}

function preparationChangeErrors(
  spec: SpellcastingDefinition,
  change: PreparationChange,
): string[] {
  if (spec.preparation.kind === 'none' && change.kind !== 'none') {
    return ['A class with no preparation cannot have a prepared-spell replacement policy.']
  }
  return []
}

function spellcastingReadinessErrors(definition: ClassEngineDefinition): string[] {
  const errors: string[] = []
  const spec = definition.spellcasting
  if (!spec) {
    for (const row of definition.progression) errors.push(...leftoverSlotColumns(row))
    return errors
  }

  errors.push(...preparationChangeErrors(spec, spec.preparationChange))

  const progression = spec.slotProgression
  if (progression === 'full' || progression === 'half' || progression === 'third') {
    if (spec.pactTableId) {
      errors.push(`slotProgression "${progression}" must not set pactTableId.`)
    }
    if (!spec.slotTableId) {
      errors.push(`slotProgression "${progression}" requires slotTableId.`)
    } else {
      const entry = slotTableEntry(spec.slotTableId)
      if (!entry) {
        errors.push(`Unknown slot table "${spec.slotTableId}".`)
      } else {
        if (entry.ruleset !== definition.ruleset) {
          errors.push(
            `Slot table "${spec.slotTableId}" is for ${entry.ruleset}, not ${definition.ruleset}.`,
          )
        }
        errors.push(...validateSlotTable(entry.id, entry.levels))
      }
    }
  } else if (progression === 'pact') {
    if (spec.slotTableId) {
      errors.push('Pact Magic must not set slotTableId.')
    }
    if (!spec.pactTableId) {
      errors.push('Pact Magic requires pactTableId.')
    } else {
      const entry = pactTableEntry(spec.pactTableId)
      if (!entry) {
        errors.push(`Unknown pact table "${spec.pactTableId}".`)
      } else {
        if (entry.ruleset !== definition.ruleset) {
          errors.push(
            `Pact table "${spec.pactTableId}" is for ${entry.ruleset}, not ${definition.ruleset}.`,
          )
        }
        errors.push(...validatePactTable(entry.id, entry.levels))
      }
    }
  } else if (progression === 'none') {
    if (spec.slotTableId) errors.push('slotProgression "none" must not set slotTableId.')
    if (spec.pactTableId) errors.push('slotProgression "none" must not set pactTableId.')
  }

  for (const row of definition.progression) {
    errors.push(...leftoverSlotColumns(row))
    if (spec.cantrips === 'table' && row.cantripsKnown == null) {
      errors.push(`Cantrip table is missing a value at level ${row.level}.`)
    }
    if (spec.preparation.kind === 'table' && row.preparedSpells == null) {
      errors.push(`Prepared-spell table is missing a value at level ${row.level}.`)
    }
    if (spec.preparation.kind === 'ability-plus-level' && row.preparedSpells != null) {
      errors.push(
        `Progression level ${row.level} authors preparedSpells, but preparation is ability-plus-level.`,
      )
    }
    if (spec.preparation.kind === 'none' && row.preparedSpells != null) {
      errors.push(`Progression level ${row.level} authors preparedSpells, but preparation is none.`)
    }
  }

  return errors
}

export function engineIsReady(definition: ClassEngineDefinition): boolean {
  return engineReadiness(definition).ok
}

/**
 * Fill levels 1–20. Later rows inherit cantrip / prepared / known / resource
 * values from earlier rows unless overridden. Slot and pact columns are not
 * inherited: they are leftover if present and fail readiness. Feature ids and
 * events do not inherit.
 */
export function completeProgression(
  overrides: Array<Partial<ClassLevelRow> & { level: number }>,
): ClassLevelRow[] {
  const byLevel = new Map<number, Partial<ClassLevelRow> & { level: number }>()
  for (const row of overrides) {
    const prev = byLevel.get(row.level)
    byLevel.set(row.level, {
      ...prev,
      ...row,
      featureIds: row.featureIds ?? prev?.featureIds,
      events: row.events ?? prev?.events,
      resourceValues:
        row.resourceValues || prev?.resourceValues
          ? { ...prev?.resourceValues, ...row.resourceValues }
          : undefined,
    })
  }
  const rows: ClassLevelRow[] = []
  for (let level = 1; level <= 20; level += 1) {
    const prev = rows[level - 2]
    const extra = byLevel.get(level)
    rows.push({
      level,
      featureIds: extra?.featureIds ?? [],
      events: extra?.events,
      cantripsKnown: extra?.cantripsKnown ?? prev?.cantripsKnown,
      preparedSpells: extra?.preparedSpells ?? prev?.preparedSpells,
      spellsKnown: extra?.spellsKnown ?? prev?.spellsKnown,
      spellSlots: extra?.spellSlots,
      pactSlotLevel: extra?.pactSlotLevel,
      pactSlotCount: extra?.pactSlotCount,
      resourceValues: extra?.resourceValues
        ? { ...prev?.resourceValues, ...extra.resourceValues }
        : prev?.resourceValues,
    })
  }
  return rows
}
